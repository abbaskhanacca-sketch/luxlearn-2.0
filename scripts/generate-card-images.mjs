#!/usr/bin/env node
/**
 * generate-card-images.mjs
 * ────────────────────────
 * Generates the per-flashcard "memorable" images from src/data/cardImages.json.
 *
 * One consistent art style (soft 3D claymation) is applied to every card from
 * the manifest's `style`/`negative` fields, so individual `scene` strings only
 * describe the subject. Concrete words get a literal subject; abstract words get
 * a sound-alike mnemonic scene (kind: "mnemonic", with a learner-facing `anchor`).
 *
 * Design goals:
 *   • Costs nothing to preview        →  --dry-run writes every final prompt to
 *                                        scripts/_card-prompts.ch8.txt and stops.
 *   • Safe to re-run                  →  skips cards whose PNG already exists
 *                                        (use --force to regenerate).
 *   • No new dependencies             →  reads .env itself, calls the image API
 *                                        with global fetch (Node 18+).
 *   • Provider-agnostic               →  --provider=gemini | openai.
 *
 * Usage:
 *   node scripts/generate-card-images.mjs --dry-run
 *   node scripts/generate-card-images.mjs --provider=gemini
 *   node scripts/generate-card-images.mjs --provider=openai --only=433,455 --force
 *
 * Output: public/cardImages/ch8/<id>.png  (matches the `file` path in the manifest)
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

// ── args ────────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (k, d) => {
  const a = args.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
const DRY_RUN = has('--dry-run');
const FORCE = has('--force');
const PROVIDER = (val('provider', 'gemini') || 'gemini').toLowerCase();
const ONLY = val('only', '') ? val('only', '').split(',').map((s) => s.trim()) : null;

// ── tiny .env loader (no dotenv dependency) ──────────────────────────────────
function loadEnv() {
  const p = join(ROOT, '.env');
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    let v = m[2].replace(/^['"]|['"]$/g, '');
    if (!(key in process.env)) process.env[key] = v;
  }
}
loadEnv();

// ── load manifest ────────────────────────────────────────────────────────────
const manifestPath = join(ROOT, 'src/data/cardImages.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const { style, negative, cards } = manifest;

function buildPrompt(card) {
  // Subject + uniform style + hard "no text" constraint. The anchor (sound-link)
  // is deliberately NOT drawn — it's for the learner, not the picture.
  return `${style} Subject: ${card.scene}. ${negative}`;
}

const entries = Object.entries(cards).filter(([id]) => !ONLY || ONLY.includes(id));

// ── dry run: write prompts and exit (no API calls, no cost) ──────────────────
if (DRY_RUN) {
  const lines = entries.map(([id, c]) => {
    const head = `# ${id}  [${c.kind}]  ${c.en}`;
    const anchor = c.anchor ? `\n# anchor: ${c.anchor}` : '';
    return `${head}${anchor}\n${buildPrompt(c)}\n`;
  });
  const out = join(__dirname, '_card-prompts.ch8.txt');
  writeFileSync(out, lines.join('\n'));
  console.log(`Dry run — ${entries.length} prompts written to ${out}`);
  console.log('Review them, then re-run without --dry-run to generate.');
  process.exit(0);
}

// ── providers: return a PNG Buffer for a prompt ──────────────────────────────
async function generateGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY not set in .env');
  const model = process.env.GEMINI_IMAGE_MODEL || 'imagen-3.0-generate-002';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:predict?key=${key}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      instances: [{ prompt }],
      parameters: { sampleCount: 1, aspectRatio: '1:1' },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
  if (!b64) throw new Error(`Gemini: no image in response: ${JSON.stringify(data).slice(0, 300)}`);
  return Buffer.from(b64, 'base64');
}

async function generateOpenAI(prompt) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY not set in .env');
  const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, prompt, size: '1024x1024', n: 1 }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const b64 = data?.data?.[0]?.b64_json;
  if (!b64) throw new Error(`OpenAI: no image in response: ${JSON.stringify(data).slice(0, 300)}`);
  return Buffer.from(b64, 'base64');
}

const generate = PROVIDER === 'openai' ? generateOpenAI : generateGemini;

// ── main loop (sequential = gentle on rate limits, resumable) ────────────────
let made = 0, skipped = 0, failed = 0;
for (const [id, card] of entries) {
  const outPath = join(ROOT, 'public', card.file);
  if (existsSync(outPath) && !FORCE) {
    skipped++;
    continue;
  }
  mkdirSync(dirname(outPath), { recursive: true });
  try {
    process.stdout.write(`[${PROVIDER}] ${id} ${card.en} … `);
    const png = await generate(buildPrompt(card));
    writeFileSync(outPath, png);
    made++;
    console.log('ok');
  } catch (err) {
    failed++;
    console.log(`FAILED — ${err.message}`);
  }
}

console.log(`\nDone. generated=${made} skipped(existing)=${skipped} failed=${failed}`);
if (failed) process.exitCode = 1;

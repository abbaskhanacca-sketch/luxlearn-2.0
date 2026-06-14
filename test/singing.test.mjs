import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Content-verification loop for the singing-flashcards pilot pack (brief):
 * every card must be internally consistent (target inside the sentence,
 * image alt text, A/B condition split, SRS link into data.json) and every
 * song-condition card must actually have its generated clip — while the app
 * itself still tolerates a missing clip at runtime (spoken fallback).
 */

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pack = JSON.parse(readFileSync(join(ROOT, 'src/data/singingCards.json'), 'utf8'));
const data = JSON.parse(readFileSync(join(ROOT, 'src/data/data.json'), 'utf8'));
const cards = pack.cards;

const norm = (t) => t.toLowerCase().replace(/[.,!?;:"'’]/g, ' ').replace(/\s+/g, ' ').trim();
const vocabById = new Map(data.vocabulary.map((v) => [v.id, v]));
const lbSentences = new Set(data.vocabulary.map((v) => norm(v.luxembourgish)));

test('pilot size is 20-30 words from one chapter (brief)', () => {
  assert.ok(cards.length >= 20 && cards.length <= 30, `got ${cards.length}`);
  assert.equal(pack.chapter, 6);
});

test('card ids are unique', () => {
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
});

test('every card links to a real data.json vocab entry (SRS/transfer hook)', () => {
  for (const c of cards) {
    const v = vocabById.get(c.cardId);
    assert.ok(v, `${c.id}: cardId ${c.cardId} not in data.json`);
    assert.ok(Array.isArray(v.audioUrls) && v.audioUrls.length > 0,
      `${c.id}: linked vocab has no LOD audio (normal-audio fallback)`);
  }
});

test('every highlight token actually appears in the sentence', () => {
  for (const c of cards) {
    const words = norm(c.sentence_lb).split(' ');
    for (const h of c.highlight) {
      assert.ok(words.includes(norm(h)), `${c.id}: "${h}" not in "${c.sentence_lb}"`);
    }
  }
});

test('sentences are short A1 material (singable in 4-8s)', () => {
  for (const c of cards) {
    const n = c.sentence_lb.split(/\s+/).length;
    assert.ok(n >= 3 && n <= 9, `${c.id}: ${n} words`);
  }
});

test('every card has an action scene + accessible alt text', () => {
  for (const c of cards) {
    assert.ok(c.scene && c.scene.length > 0, `${c.id}: no scene`);
    assert.ok(c.image_alt && c.image_alt.length >= 10, `${c.id}: weak alt text`);
    assert.ok(c.sentence_en && c.target_en, `${c.id}: missing English meaning`);
  }
});

test('A/B condition split is balanced (learning verification loop)', () => {
  const song = cards.filter((c) => c.condition === 'song').length;
  const spoken = cards.filter((c) => c.condition === 'spoken').length;
  assert.equal(song + spoken, cards.length);
  assert.ok(Math.abs(song - spoken) <= 1, `unbalanced: ${song} song vs ${spoken} spoken`);
});

test('lod=true sentences are verbatim data.json entries (human audio exists)', () => {
  for (const c of cards.filter((c) => c.lod)) {
    assert.ok(lbSentences.has(norm(c.sentence_lb)),
      `${c.id}: lod=true but "${c.sentence_lb}" is not verbatim in data.json`);
  }
});

test('every released card is flagged for language review (pilot gate)', () => {
  for (const c of cards) assert.equal(c.needs_review, true, c.id);
});

test('song-condition cards have their generated clip on disk', () => {
  for (const c of cards.filter((c) => c.condition === 'song')) {
    assert.ok(existsSync(join(ROOT, 'public/songs', `${c.id}.wav`)),
      `${c.id}: public/songs/${c.id}.wav missing — run scripts/make_songs.py`);
  }
});

/**
 * Client for the local AI engine (Python/FastAPI backend).
 * Dev: proxied by Vite to http://localhost:8000. Prod: same origin.
 */
import PICTURE_CATALOG from "../data/pictures.json";
import SKILLS_CATALOG from "../data/skills.json";

const BASE = "";

/**
 * Weak-Spots taxonomy — bundled copy of app/data/skills.json (the FIXED ~20-skill
 * list). Bundled so the Weak-Spots screen can resolve a skill's label + `teaches`
 * remediation pointer with no extra round-trip; the live `/api/weak-spots` summary
 * already embeds this metadata, so this is a label/route fallback.
 */
export const SKILLS = Array.isArray(SKILLS_CATALOG?.skills) ? SKILLS_CATALOG.skills : [];

const OFFLINE_MSG = "Can't reach the tutor engine — make sure the local server is running (./run.sh).";

/**
 * Picture-description scenes — bundled catalog (src/data/pictures.json): 75 real
 * Creative-Commons photos, 5 per Sproochentest topic, each with topic id,
 * per-photo `expected_points` (the FIXED 7-key coverage set), and `credit`
 * (author/license/source). Bundled so the chooser works with NO backend/proxy
 * dependency; the images are static files under /pictures/<topic>/<id>.jpg.
 */
const PICTURE_FALLBACK = PICTURE_CATALOG;

async function jpost(path, body) {
  let r;
  try {
    r = await fetch(BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
  } catch {
    const e = new Error(OFFLINE_MSG);
    e.offline = true;
    throw e;
  }
  if (!r.ok) {
    let detail = r.status + "";
    try { detail = (await r.json()).detail || detail; } catch {}
    const err = new Error(detail);
    err.status = r.status;
    err.busy = r.status === 503;
    throw err;
  }
  return r.json();
}

export const ai = {
  health: () => fetch(BASE + "/api/health").then((r) => r.json()).catch(() => ({})),
  warm: () => fetch(BASE + "/api/warm", { method: "POST" }).catch(() => {}),
  // Always resolve to an array so the UI never crashes on a 404/error/wrong server.
  // Each theme: { id, title_en, title_lb, questions:[{lb,en,follow_ups[]}], needs_review?, note? }.
  themes: () =>
    fetch(BASE + "/api/themes")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => (Array.isArray(d) ? d : []))
      .catch(() => []),

  // Hand-verified examiner questions for one theme.
  // Resolves to { id, title_en, title_lb, needs_review, note, questions:[{lb,en,follow_ups[]}] };
  // questions is always an array so the UI never crashes on a 404/error.
  themeQuestions: (theme_id) =>
    fetch(BASE + "/api/themes/" + encodeURIComponent(theme_id) + "/questions")
      .then((r) => (r.ok ? r.json() : { questions: [] }))
      .then((d) => ({ ...d, questions: Array.isArray(d?.questions) ? d.questions : [] }))
      .catch(() => ({ questions: [] })),

  // Picture-description scenes. Prefers the live `/api/pictures` list (carries
  // per-scene scene_tags + expected_points); falls back to the hardcoded 6-id
  // contract list so the scene chooser always renders. Always resolves to a
  // non-empty array so the UI never crashes.
  pictures: () => Promise.resolve(PICTURE_CATALOG),

  // `persona` is only meaningful for roleplay mode (one of the persona ids from
  // src/data/personas.js, or null). `picture_id` is only meaningful for picture
  // mode (one of the scene ids, or null). Both are null-safe + backward
  // compatible: callers that omit them send null.
  converseStart: (mode, theme_id, persona = null, picture_id = null) =>
    jpost("/api/converse/start", {
      mode,
      theme_id,
      persona: persona ?? null,
      picture_id: picture_id ?? null,
    }),
  converseTurn: (session_id, text) => jpost("/api/converse/turn", { session_id, text }),
  converseFeedback: (session_id, user_text, last_tutor) =>
    jpost("/api/converse/feedback", { session_id, user_text, last_tutor }),
  converseEnd: (session_id) => jpost("/api/converse/end", { session_id, text: "" }),

  listeningNew: (theme_id, genre) => jpost("/api/listening/new", { theme_id, genre }),
  listeningResult: (correct, total, level) => jpost("/api/listening/result", { correct, total, level }),

  /* ---- MOCK EXAM (timed A2 Sproochentest simulation) -------------------
     A server-driven phase machine: "intro" → "topic_qa" → "picture" → "wrap".
     The server owns the clock: each phase carries a `deadline_ts` (epoch
     seconds) + `time_remaining` (seconds) and advances when the question
     budget is spent OR the deadline passes. Turns carry NO correction/feedback
     (exam conditions). `examEnd` returns the scored RUBRIC for the debrief. */

  // Start a timed mock. `topicId` optional (server picks one if omitted);
  // `short:true` → quick daily mock with shorter per-phase deadlines.
  // → { session_id, phase:"intro", examiner:{name,greeting}, question,
  //     topic:{id,title_lb,title_en}, deadline_ts, time_remaining }
  examStart: ({ topicId = null, short = false } = {}) =>
    jpost("/api/exam/start", { topic_id: topicId ?? null, short: !!short }),

  // Submit the candidate's spoken/typed turn. The examiner replies strictly
  // (no hints, no correction). → { phase, question, deadline_ts,
  //   time_remaining, picture? }  — `picture` ({id,file,title_en}) is present
  // ONLY while phase==="picture" so the UI can render the scene.
  examTurn: (session_id, text) => jpost("/api/exam/turn", { session_id, text }),

  // Close + grade. → { result: RUBRIC } (5 fixed criteria, verdict, 3 actions,
  // formative_note). FORMATIVE only — not an official INLL score.
  examEnd: (session_id) => jpost("/api/exam/end", { session_id }),

  /* ---- WEAK SPOTS (skill-tagged mistake tracking) ---------------------
     A fixed ~20-skill taxonomy; every mistake is tagged to one skill. The
     summary is ranked by exam-impact priority. Spoken/exam mistakes are tagged
     server-side (LLM, verified-only) + deterministically (intrusion, picture
     coverage); LESSONS post their own pre-tagged observations here. */

  // The exam-impact-ranked weak spots. → { count, items:[{ skill_id, label,
  // category, summary, exam_weight, status, priority, mistake_count,
  // correct_streak, teaches, examples:[{wrong,correct,note,source}] }] }.
  // Always resolves to a safe shape so the Home card never crashes offline.
  weakSpots: (limit = 12) =>
    fetch(BASE + "/api/weak-spots?limit=" + limit)
      .then((r) => (r.ok ? r.json() : { count: 0, items: [] }))
      .then((d) => ({ count: d?.count || 0, items: Array.isArray(d?.items) ? d.items : [] }))
      .catch(() => ({ count: 0, items: [] })),

  // Post a batch of DETERMINISTIC observations (a lesson knows its own skill).
  // Best-effort + fire-and-forget: never blocks the UI, swallows offline errors.
  observeSkills: (observations) => {
    if (!Array.isArray(observations) || observations.length === 0) return Promise.resolve(null);
    return jpost("/api/skills/observe", { observations }).catch(() => null);
  },

  // Hide a weak spot. Best-effort.
  dismissWeakSpot: (skill_id) =>
    jpost(`/api/weak-spots/${encodeURIComponent(skill_id)}/dismiss`, {}).catch(() => null),

  /* ---- FIX MY MISTAKES (adaptive mistake-review drill) -----------------
     A short active-recall session built from the weak spots that are DUE in
     the spaced-review schedule. Grading happens SERVER-SIDE (deterministic
     wherever possible); the first graded attempt per skill is recorded in
     the one shared ledger, retries are practice only. */

  // → { count } of due weak spots (badges/recap CTAs). Safe offline.
  fixDue: () =>
    fetch(BASE + "/api/fix/due")
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((d) => ({ count: d?.count || 0 }))
      .catch(() => ({ count: 0 })),

  // → { session_id, items:[{ item_id, skill_id, label, category, why, kind,
  //     prompt_en, context_lb, context_en, picture?, target?, min_words? }] }
  // items NEVER carry the expected answer (it returns with a wrong attempt).
  fixStart: () => jpost("/api/fix/start", {}),

  // Grade one answer. attempt=1 is recorded in the ledger; >1 = retry
  // (practice only). via_choice=true marks the easier multiple-choice step
  // (never counted as independent recall).
  // → { correct: true|false|null, note, recorded, explain, expected,
  //     choices?, state:{status, correct_streak, next_review_at} }
  fixAttempt: (session_id, item_id, answer, attempt = 1, via_choice = false) =>
    jpost("/api/fix/attempt", { session_id, item_id, answer, attempt, via_choice }),

  // → { independent[], with_help[], missed[], unchecked[], improving[],
  //     resolved[], next_due, due_remaining }
  fixEnd: (session_id) => jpost("/api/fix/end", { session_id }),

  async asr(blob) {
    const fd = new FormData();
    fd.append("audio", blob, "rec.webm");
    let r;
    try {
      r = await fetch(BASE + "/api/asr", { method: "POST", body: fd });
    } catch {
      const e = new Error(OFFLINE_MSG); e.offline = true; throw e;
    }
    if (!r.ok) throw new Error("Couldn't transcribe (server error)");
    return (await r.json()).text;
  },
};

/* ---- TTS playback (caches by text; rate<1 = slower) ---- */
const _cache = new Map();
let _current = null;

export async function speak(text, rate = 1) {
  if (!text) return;
  try {
    let url = _cache.get(text);
    if (!url) {
      const r = await fetch(BASE + "/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!r.ok) throw new Error("tts");
      url = URL.createObjectURL(await r.blob());
      _cache.set(text, url);
    }
    if (_current) _current.pause();
    _current = new Audio(url);
    _current.playbackRate = rate;
    await _current.play().catch(() => {});
  } catch { /* voice not ready */ }
}

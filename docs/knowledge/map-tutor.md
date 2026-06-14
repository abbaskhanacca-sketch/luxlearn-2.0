# Map: AI-Tutor / Conversation System

Purpose: a complete end-to-end map of the existing AI-tutor so we know exactly where to add
(a) persona/role modes, (b) an AI-examiner mock-exam mode, and (c) a picture-description mode.

Exam targets (fixed): **speaking A2, listening B1** (`config.TARGET_SPEAKING/LISTENING`, verified against INLL).

---

## 1. Architecture at a glance

```
Browser (React SPA)
  src/pages/TutorPage.jsx      ← UI: Converse view + Listening view
  src/utils/aiApi.js           ← thin fetch client (ai.*, speak())
        │  HTTP (Vite proxies /api → localhost:8000 in dev; same-origin in prod)
        ▼
FastAPI backend  (app/backend/)
  main.py                      ← app, /api/health /warm /asr /tts, SPA fallback
  routers/converse.py          ← /api/converse/{start,turn,feedback,end}
  routers/listening.py         ← /api/listening/{new,result}
  routers/vocab.py, progress.py
  brain.py     (Gemini)        ← reply / opening / feedback / verify / listening / summary
  speech.py    (local models)  ← ZLS VITS TTS + uni.lu Whisper ASR
  content.py                   ← themes.json + trusted vocab grounding
  db.py        (SQLite)        ← Profile, SessionLog, Turn, ErrorItem, Vocab
  config.py                    ← env, model ids, paths, exam targets
```

Single-user app. `Profile` is always row id=1 (`speaking_level`, `listening_level`,
`lb_ratio`, `correction_mode`).

---

## 2. The converse flow (start / turn / feedback / end)

Reply and correction are **deliberately decoupled** so the slow correction never blocks the
spoken turn the user is waiting on. The frontend (`ConverseView` in TutorPage.jsx) drives it:

1. **start** — user picks `convMode` (`interview` | `roleplay`) + optional theme, taps Start.
   `ai.converseStart(mode, themeId)` → backend opens a `SessionLog`, calls
   `brain.opening()`, returns the tutor's first Luxembourgish line. UI `speak()`s it.
2. **turn** — user speaks (mic→ASR fills an *editable* draft; user confirms/edits, never
   auto-sent) or types, then Send. `ai.converseTurn(session_id, text)` → backend rebuilds
   history from `Turn` rows, calls `brain.reply()`, persists a new `Turn`, returns
   `{turn_id, reply_lb, reply_en}`. UI `speak()`s `reply_lb`.
3. **feedback** — fired *after* the turn renders (async, non-blocking) unless it was a Help
   request. `ai.converseFeedback(session_id, user_text, last_tutor)` → `brain.feedback()`
   (+`brain.verify()` against trusted vocab) → persists recurring `ErrorItem`s and auto-adds
   verified `Vocab`. Returns `{correction, errors, vocab, vocab_added}`. UI shows only
   `correction` as an amber recast bubble.
4. **end** — `ai.converseEnd(session_id)` → top-8 `ErrorItem`s by count → `brain.session_summary()`
   → English markdown debrief, stored on `SessionLog.summary`.

Resilience contract: a busy/exhausted model raises `BrainBusy` → HTTP **503**. The frontend
keeps the user's message and offers retry (never a lost message). `feedback` swallows busy and
just returns empty (conversation already moved on).

Helper UI affordances in the composer: **Help** (sends a canned `HELP_PROMPT`, skips feedback),
**Repeat** (`speak(last,1)`), **Slower** (`speak(last,0.7)`).

---

## 3. Exact API contract (request → response)

All POST, JSON, under `/api`. Client lives in `src/utils/aiApi.js`.

| Endpoint | Request | Response |
|---|---|---|
| `GET /api/health` | – | `{ok, brain_configured, gemini_model, speaking_target, listening_target}` |
| `POST /api/warm` | – | `{ready:true}` (loads speech models) |
| `GET /api/themes` *(route TBD — see note)* | – | `[{id, title_en, title_lb, prompts}]` |
| `POST /api/converse/start` | `{mode, theme_id?}` | `{session_id, mode, theme:{id,title_en,title_lb}, reply_lb, reply_en}` |
| `POST /api/converse/turn` | `{session_id, text}` | `{turn_id, reply_lb, reply_en}` |
| `POST /api/converse/feedback` | `{session_id, user_text, last_tutor}` | `{correction, errors[], vocab[], vocab_added[]}` |
| `POST /api/converse/end` | `{session_id, text:""}` | `{summary, turns}` |
| `POST /api/listening/new` | `{theme_id?, level?, genre?}` | `{title, genre, transcript_lb, questions[{question_en,options_en[],answer_index,explanation_en}], level, theme}` |
| `POST /api/listening/result` | `{correct, total, level}` | `{accuracy, listening_level}` |
| `POST /api/asr` | multipart `audio` (webm/opus/m4a/wav) | `{text}` |
| `POST /api/tts` | `{text}` | `audio/wav` bytes |

`mode` is validated against `REGISTER_BY_MODE` in converse.py; an unknown mode silently falls
back to `interview`. `error` items: `{category(grammar|vocab|gender|wordorder|spelling), wrong, correct, note}`.

**NOTE / gap to verify:** the client calls `GET /api/themes` and `ai.themes()` defends against a
404, but no `/api/themes` route was found in the files read (main.py, converse.py, listening.py).
It likely lives in `vocab.py`/`progress.py` (not read) or is currently missing. Confirm before
relying on it; if missing it must be added (trivially: `content.load_themes()`).

---

## 4. How the system prompt / grounding is built (brain.py)

Layered, all assembled in `brain.py`:

- **`_BASE`** — global persona+rules: warm patient tutor for the Sproochentest; correct LOD
  Lëtzebuergesch only, never invent words, never bridge via German/French; learner speaks
  Pashto/Urdu/English so all meta-explanations are **English**; treat odd words as possible ASR
  mishearings; keep LB short; **return strictly valid JSON**.
- **`REGISTER_RULES`** = `{formal, informal, context}`. Chosen per mode by
  `REGISTER_BY_MODE = {interview:formal, picture:formal, roleplay:context, free:informal}`
  in converse.py (`_register(mode)`).
- **Per-mode task line** in `Brain.reply()` via a `mode_rule` dict already containing
  `interview`, `roleplay`, **`picture`**, `free`. (Picture text exists in the brain but is not
  yet wired into the UI or `REGISTER_BY_MODE`/the frontend `MODES` list — see hooks.)
- **System assembled** as: `_BASE` + `TASK: {mode_rule}` + register rule + learner level + the
  "ONE short LB turn" instruction + the required JSON shape.
- **History**: last 10 `Turn` rows mapped to Gemini `Content` (`user`/`model`), then the new
  user turn appended.
- **Grounding to trusted vocab**: `content.trusted_word_list()` (from `src/data/data.json`, the
  existing lod.lu-validated LuxLearn vocabulary) is injected only in `verify()` to drop any
  proposed correction that isn't confidently correct LOD. Themes come from `app/data/themes.json`
  (15 themes, each `{id, title_en, title_lb, prompts[]}`).

`_generate()` is the shared resilient call: model-fallback chain
`[GEMINI_MODEL] + [gemini-2.0-flash, gemini-2.5-flash-lite, gemini-2.5-flash]`, retry/backoff,
JSON repair (`_parse_json` strips fences, slices `{…}`), 30s timeout, `temperature=0.6`,
`response_mime_type=application/json` when `want_json`. Default model `gemini-2.5-flash`.

---

## 5. How TTS voice is chosen (speech.py + aiApi.js)

- **One fixed voice.** TTS = ZLS VITS single-speaker **male** model
  (`denZLS/luxembourgish-male-vits-tts`, `checkpoint_53442.pth`). No speaker/voice selection
  parameter exists — `synthesize(text)` takes text only.
- **Lowercase-only constraint:** `self._synth.tts(sent.lower())` — the model vocab is
  lowercase-only. Any persona/examiner/picture output is spoken in the same single male voice,
  lowercased, regardless of register.
- Sentence-split on `.!?`, 150 ms silence gaps stitched, returned as WAV bytes.
- **Rate is the only client-side variation:** `speak(text, rate)` sets `audio.playbackRate`
  (`1` normal, `0.7` slow). Responses cached by exact text string in a `Map`.
- ASR = uni.lu Whisper (`unilux/whisper-medium-v1-luxembourgish`), ffmpeg→16 kHz mono, forced
  `language="lb"`. Mic flow fills an editable draft; the user always confirms before send.

**Constraints to design around:** single ZLS **male** voice (no per-persona timbre — persona
must be conveyed by *wording/register*, not voice), **lowercase-only** TTS, **Gemini** brain
(JSON-only, free-tier rate limits → expect 503s, must degrade gracefully).

---

## 6. Concrete hook points + reusable pieces

### Reusable pieces (use these, don't rebuild)
- `Brain._generate()` — resilient JSON call (fallback/retry/repair). Every new brain method
  should route through it.
- `_BASE` + `REGISTER_RULES` — the grounding spine; extend, don't replace.
- `content.load_themes()` / `pick_theme()` / `trusted_word_list()` — themes + grounding.
- `speak()` / `ai.asr()` / the mic→editable-draft pattern in `ConverseView`.
- `SessionLog` / `Turn` / `ErrorItem` carry `mode` + `theme` strings already — persona/examiner
  state can ride on these with minimal schema change.
- The `Message` renderer + composer in TutorPage.jsx — reuse for any chat-style mode.

### (a) Persona / role modes (Friendly neighbor, Strict INLL examiner, Funny colleague, Commune receptionist, Parent at school gate, Café owner, Bus driver, Doctor's receptionist)
These are a **roleplay sub-flavor**, not a new transport layer. Cheapest correct design:
1. **brain.py** — add a `PERSONAS` dict `{id: {label, register, persona_rule}}` and accept an
   optional `persona` arg in `reply()`/`opening()`. Append `persona_rule` (character + setting +
   goal) to the system after the `roleplay` `mode_rule`. Map each persona's register
   (examiner/receptionist/commune → formal `Dir`; neighbor/colleague/café/bus → `du`).
2. **converse.py** — add `persona: str|None` to `StartReq`; store it (new nullable
   `SessionLog.persona` column in db.py, or reuse `theme`/`mode`). Pass through `start`/`turn`/
   `feedback` so every turn stays in character. `_register()` can defer to the persona's register.
3. **aiApi.js** — `converseStart(mode, theme_id, persona)`.
4. **TutorPage.jsx** — persona picker shown when `convMode === "roleplay"`; pass `persona` into
   `ai.converseStart`. No new endpoints, no TTS change (single voice; character via wording).

### (b) AI-examiner mock-exam mode (full Sproochentest mock)
Distinct from a one-line `interview` turn — it needs **structure, phases, and scoring**. Two
viable shapes; recommend a **new router** to keep converse.py clean:
1. **New `routers/exam.py`** with `/api/exam/{start,turn,end}` mirroring converse's
   start/turn/feedback/end contract, plus exam-specific state: phase tracker
   (intro → topic talk → Q&A → picture/role-play → wrap), a question budget, and a rubric.
2. **brain.py** — add `exam_turn()` (strict INLL examiner persona, formal `Dir`, neutral, no
   hand-holding — explicitly the *opposite* of `_BASE`'s "offer a starter phrase") and
   `exam_grade()` returning a CEFR-style A2 verdict per criterion (range, accuracy, fluency,
   interaction, pronunciation-from-transcript) + pass/borderline/fail. Reuse `_generate()`.
3. **Persist** a richer `SessionLog` (`kind="exam"`) and an exam-result blob; reuse `ErrorItem`
   accumulation for the debrief. End screen shows the rubric, not just bullets.
4. **Frontend** — promote to a top-level tab (alongside Converse/Listening in the header `Seg`s)
   or a third converse sub-mode. Suppress live feedback during the exam; reveal only at `end`
   (mirrors real exam conditions).
   *Reuse* the "Strict INLL examiner" persona from (a) as the exam's voice.

### (c) Picture-description conversation mode
Brain support already exists (`mode_rule["picture"]`, register `formal`); it's **not wired into
the UI** — the `MODES` list shows a disabled "Picture (soon)" button.
1. **Pick an image source** — either ship a small set of B1-style picture prompts (add to
   `app/data/`, e.g. `pictures.json` with `{id, url/path, title_en, expected_points[]}`) or have
   Gemini *describe a scene in words* for the learner to talk about (no real image needed for a
   first cut). Recommend bundled static images for exam realism.
2. **converse.py** — allow `mode="picture"` from the UI (it's already in `REGISTER_BY_MODE`);
   add the picture id/payload to `StartReq` and stuff the scene context into the opening so the
   brain's existing `picture` `mode_rule` has something concrete to anchor on.
3. **TutorPage.jsx** — enable the third `MODES` entry, render the image above the chat, keep the
   same turn/feedback loop. TTS/ASR unchanged.
4. Optional: a brain `picture_prompt()` to generate `expected_points` for scoring overlap with
   the learner's description (feeds nicely into examiner-mode picture phase).

### Shared notes for all three
- TTS is one male, lowercase voice — **persona/role is conveyed through register + wording,
  never voice timbre.** Keep LB output lowercased-friendly.
- Everything must degrade on `BrainBusy`→503 with the existing keep-message-and-retry UX.
- Add new modes to `REGISTER_BY_MODE` so `_register()` picks the right `Dir`/`du`.
- Confirm/Add the `/api/themes` route (see §3 note) since the UI already depends on it.

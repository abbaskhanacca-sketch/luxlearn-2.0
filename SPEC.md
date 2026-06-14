# Luxembourgish Practice Tutor — Specification

> An AI tutor that speaks Luxembourgish and trains you to pass the
> **Sproochentest Lëtzebuergesch** (the oral language test for Luxembourg
> naturalisation). Voice-first, runs locally on your Mac, free, reachable
> from your phone.

_Status: v1 spec. Author: requirements grilled 2026-06-02. Single-user, personal._

---

## 1. The goal: the Sproochentest (verified against INLL)

The Sproochentest is **purely oral** — no reading or writing on paper. It has two
independent parts, at **different CEFR levels**:

| Part | Level | Format | Duration |
|---|---|---|---|
| **Speaking** (expression orale) | **A2** | With two examiners. (1) A short interview on a topic you choose from 2 options; (2) describe a picture you choose from 3 images. | ~10 min (2 × 5) |
| **Listening** (compréhension de l'oral) | **B1** | On a tablet. Three audio texts — a radio message, an everyday conversation, a topic presentation/exchange — each with a multiple-choice questionnaire. | ~25–35 min |

**Pass rule:** you need ≥50% on speaking; a weak speaking score can be partly
**compensated** by your listening score if the combined average reaches 50%.

**Design consequence:** the hard-to-build productive skill only needs **A2**
(achievable from an A1 start). The genuinely harder bar is **B1 listening**.
So the app weights listening comprehension heavily and trains speaking toward the
two *specific* A2 task formats (topic interview + picture description), not generic
fluency.

> Note: cited level figures occasionally appear swapped on third-party blogs.
> This spec follows the official INLL description (A2 speaking / B1 listening).
> **Re-verify on the official INLL page before exam booking.**

---

## 2. The learner (you)

- **Current level:** ~A1 (greetings, numbers, simple phrases).
- **Languages:** Pashto, Urdu, English (fluent). **No German or French.**
  - → All explanations and corrections in **English**.
  - → **No German cognate shortcut** (most learners lean on German, since
    Luxembourgish is ~70% mutually intelligible with it — you can't). Vocabulary
    starts closer to zero. Minor upside: English is also West-Germanic, so the tutor
    can anchor occasional words (Haus→house, Waasser→water, gutt→good, Mëllech→milk).
- **Timeline:** exam ~3–6 months out → ship a lean, genuinely useful v1 fast, then
  iterate weekly.
- **Target:** climb to **A2 speaking** and **B1 listening**.

---

## 3. Product principles

1. **Voice-first.** The exam is oral; you speak and the tutor speaks back. Text is a
   visible safety net, not the main channel.
2. **Free and local by default.** Speech runs on your Mac at $0 and offline. The only
   cloud dependency is the free-tier language brain (text only).
3. **Correctness over polish.** A low-resource language means models can produce
   subtly wrong Luxembourgish; the system grounds and verifies content so you don't
   memorise mistakes.
4. **Map everything to the real exam.** Every mode corresponds to an actual exam task
   or a stepping stone toward one.
5. **Meet the A1 learner, fade the scaffolding.** Heavy English support early; the
   Luxembourgish ratio rises as you improve.

---

## 4. Architecture

```
        ┌──────────────────────── Your Mac ────────────────────────┐
Phone /  │                                                          │
Mac      │   ┌─────────────┐   audio   ┌──────────────────────┐    │
browser ─┼──▶│  Web UI      │──────────▶│  FastAPI backend      │   │
(HTTPS   │   │ (responsive) │◀──────────│                       │   │
via      │   └─────────────┘   audio   │  • ASR  (local)       │   │
Tailscale)│        ▲          + text    │  • TTS  (local)       │   │
         │         │                    │  • Orchestrator       │   │
         │         └────────────────────│  • SQLite (progress)  │   │
         │                              │  • Content/grounding  │   │
         │                              └──────────┬────────────┘   │
         └─────────────────────────────────────────┼───────────────┘
                                                    │ text only
                                                    ▼
                                          Gemini free-tier API (cloud)
```

### 4.1 Speech (local, free, on the Mac)

- **ASR (your speech → text):** University of Luxembourg LuxASR Whisper fine-tune,
  e.g. [`unilux/whisper-medium-v1-luxembourgish`](https://huggingface.co/unilux/whisper-medium-v1-luxembourgish)
  (WER ~10–13%, Open Weights). Run via 🤗 Transformers / `whisper.cpp` on Apple
  Silicon. Hosted fallback: [luxasr.uni.lu](https://luxasr.uni.lu/).
- **TTS (text → Luxembourgish voice):** official ZLS voice
  [`denZLS/luxembourgish-male-vits-tts`](https://huggingface.co/denZLS/luxembourgish-male-vits-tts)
  (VITS), with Meta MMS-TTS `lb` as a fallback. Clear, native, steady — ideal for a
  learner; a notch below ElevenLabs' *expressiveness*, which is irrelevant for A2/B1.
- **Why not an all-in-one realtime API (OpenAI Realtime / Gemini Live)?**
  Luxembourgish is not a supported language on those — quality would be poor. Rejected.
- **Why not ElevenLabs?** Best naturalness, but its free tier (~10k chars/month ≈ 10
  min of speech) can't sustain daily practice, and expressiveness isn't what passes
  the exam. **ASR and TTS are built as swappable modules**, so ElevenLabs (or
  anything else) can be dropped in later behind the same interface.

### 4.2 Brain (cloud, free tier)

- **Gemini free-tier API** drives conversation, generates exam-style content,
  produces corrections and feedback. Chosen for: $0, frontier-class, decent
  Luxembourgish, generous limits. (Trade-off accepted: needs internet; conversation
  *text* leaves the Mac — see Privacy.)
- **Grounding + verification (accuracy guardrail):** before content reaches you, the
  brain is anchored to authentic Luxembourgish sources and lightly checked:
  - **LOD** (Lëtzebuerger Online Dictionnaire) for words, genders, spelling.
  - The curated **official Sproochentest theme list** (see §6).
  - Authentic text (e.g. RTL.lu) for natural phrasing.
  - A verification pass flags low-confidence vocab/grammar before it's taught.
- **Brain provider is also swappable** (Claude / local model) behind one interface.

### 4.3 Form factor & networking

- **Local web app:** FastAPI backend + responsive browser UI. No native packaging.
- **Phone access anywhere via Tailscale:** Tailscale Serve gives the Mac a stable
  name and **valid HTTPS** — required because phone browsers block microphone access
  on plain `http://`. Works on any network while the Mac is awake/online.
- Mac-browser use works the same way (just open the local URL).

---

## 5. Features

### v1 (build now)
1. **Spoken conversation + gentle correction** (§5.1)
2. **B1 listening drills** (§5.2)
3. **Guided A1→target path + vocabulary SRS** (§5.3)
4. **Adaptive progress profile + dashboard** (§5.4)

### Later (v2+)
- **Full mock-exam simulation** — timed, end-to-end run of the real format
  (3-text listening MCQ + A2 topic interview + picture description) with a scored
  report. The north star, assembled from v1 pieces.
- **Pronunciation feedback** (phoneme-level) — technically hard; deferred.
- Examiner "hard mode" (voice-only, no transcript), streak/gamification, additional
  voices, hands-free voice-activity detection.

### 5.1 Spoken conversation + correction
- **Loop:** push-to-talk (tap to record, tap to send) → ASR → brain replies in
  Luxembourgish (audio + text) → gentle correction. **Type fallback** when you can't
  speak or ASR fails.
- **Transcripts always visible:** what the ASR *heard* (so you catch misrecognitions)
  and the tutor's Luxembourgish text. **Tap any word → English gloss.**
- **Correction style — gentle, after each turn:** the tutor first replies naturally to
  keep the conversation alive, then shows a short English note — *what you said* vs
  *the correct way* (a "recast"). It targets errors that matter for A2, not every slip.
  **Recurring mistakes are summarised at session end.** Correction depth adjustable
  (immersion / gentle / strict) — defaults to gentle; toggle can come later.
- **Topics** drawn from the official theme spine, pitched at your current level.

### 5.2 B1 listening drills (the real challenge)
- Mirrors exam Part 2: the tutor (local TTS) plays a short Luxembourgish audio of one
  of the three exam genres — **radio message**, **everyday conversation**, **topic
  presentation** — then asks **multiple-choice** comprehension questions.
- Controls a learner needs that the real exam lacks: replay, slow-down, reveal
  transcript *after* answering, per-question explanation in English.
- Difficulty climbs A1→A2→B1 as comprehension improves.

### 5.3 Guided path + vocabulary SRS
- **Structured spine** so an A1 learner climbs instead of just chatting: themed
  vocabulary + bite-size grammar, sequenced toward A2 speaking / B1 listening.
- **Vocabulary SRS:** spaced-repetition flashcards (FSRS or SM-2). Seeded from the
  official A2/B1 themed word lists (LOD-validated); **words you fumble in conversation
  or drills are auto-added** to your deck.
- Themes follow the official Sproochentest set: family, work, housing, health,
  shopping, transport, leisure, Luxembourg life/culture, etc.

### 5.4 Adaptive progress profile
- **Local SQLite** stores: session history, recurring-error log, vocab SRS state,
  grammar points seen/mastered, and a **per-skill level estimate** (speaking vs
  listening tracked separately, since their exam targets differ).
- The app **auto-adjusts** difficulty and the **Luxembourgish-vs-English ratio** as
  you improve, and **resurfaces weak spots**.
- **Dashboard:** estimated level per skill vs target (A2 speaking / B1 listening),
  streak, weak themes, vocab due, recent sessions.

---

## 6. Content strategy — hybrid (curated spine + AI practice)
- **Curated backbone (fixed, accurate, local):** the official Sproochentest theme
  list + an A2/B1 **seed vocabulary**, validated against the **LOD**. Stored in the
  repo / SQLite. This anchors everything and never drifts.
- **AI-generated practice (infinite):** Gemini generates fresh dialogues, listening
  scripts, drills, and questions **grounded in that backbone** and rendered to audio
  by the local TTS. You never run out, and content stays on-target.
- A backbone-gathering task (collect & LOD-validate themes + seed vocab) is part of
  the v1 build.

---

## 7. Data model (SQLite, local) — initial sketch
- `profile` — level estimates (speaking, listening), settings, LB/English ratio.
- `sessions` — type, timestamp, duration, summary, errors logged.
- `vocab` — lemma, gender, gloss(en), theme, example; SRS fields (due, ease,
  interval, reps, lapses).
- `errors` — normalized recurring mistakes (category, your form, correct form, count).
- `grammar_points` — id, description, status (introduced/practising/mastered).
- `content_cache` — generated+verified dialogues/drills (reuse, offline, audit).
- `theme_spine` / `seed_vocab` — curated backbone (may live as repo data files).

---

## 8. UX / interaction loop
- One responsive web UI; primary surfaces: **Converse**, **Listen**, **Learn**
  (path + SRS), **Progress**.
- Mic = big push-to-talk button; clear recording/sending/thinking/playing states
  (network round-trip to the Mac is visible so it never feels frozen).
- Every Luxembourgish line: play/replay audio + tappable word glosses.
- Mobile-first layout (you'll often practise on the phone).

---

## 9. Privacy
- **Your speech audio never leaves your Mac** — ASR and TTS are local.
- **Conversation text** (your transcribed turns + prompts) **is sent to Gemini**
  (Google) to generate replies. Acceptable per your choice; documented here so it's
  explicit. Swapping in a local brain later would make the app fully offline/private.
- All progress data is local SQLite on your Mac. No accounts, no third-party storage.

---

## 10. Tech stack (implementation)
- **Backend:** Python + **FastAPI**. Audio in/out as WAV/opus over HTTP(S).
- **Speech:** 🤗 Transformers + PyTorch (or `whisper.cpp` for ASR) on Apple Silicon.
  ASR/TTS behind a thin `SpeechEngine` interface (swappable).
- **Brain:** Gemini API client behind a thin `Brain` interface (swappable).
- **Frontend:** lightweight responsive SPA (vanilla JS/HTMX or a small React app),
  `MediaRecorder` for mic, `<audio>` for playback. Dependency-light by default.
- **Storage:** SQLite via SQLModel/SQLAlchemy.
- **Networking:** Tailscale Serve for HTTPS + remote reach.
- **Env:** Python venv; pinned `requirements.txt`; models cached under the project.

---

## 11. Risks & open questions
1. **Local speech quality on your Mac (the core bet).** Validated by a POC *before*
   building the full app (see §12). If TTS sounds too robotic or ASR mis-hears your
   accent too often → swap model (MMS / luxasr.uni.lu / a paid engine).
2. **Mac specs / Apple Silicon** — confirm chip + RAM to size models (medium Whisper
   vs small). _Open: which Mac?_
3. **Gemini Luxembourgish accuracy & free-tier limits** — grounding + verification
   mitigate; monitor for rate limits during heavy practice.
4. **Latency over Tailscale from the phone** — record→ASR→brain→TTS→audio round-trip;
   measure and, if needed, stream/segment audio.
5. **Curated backbone sourcing** — official theme list + seed vocab need gathering and
   LOD validation (a v1 task).
6. **Your accent in ASR** — Pashto/Urdu-influenced Luxembourgish may raise WER;
   transcripts-visible design lets you catch and correct it.

---

## 12. Plan
**Phase 0 — Speech POC (next, de-risks everything):**
On your Mac, stand up a minimal script/page that (a) speaks a Luxembourgish sentence
with the ZLS TTS and (b) transcribes a recording of you with the LuxASR Whisper.
You judge the quality. Decide go / swap-model / rethink **before** building the app.

**Phase 1 — v1 (lean, usable):**
FastAPI skeleton + `SpeechEngine`/`Brain` interfaces → conversation loop with gentle
correction → B1 listening drills → vocab SRS + minimal guided path → SQLite progress
+ dashboard → Tailscale phone access. Curate the theme/vocab backbone alongside.

**Phase 2+ — iterate weekly:** adaptivity tuning, full mock-exam simulation,
pronunciation feedback, examiner hard-mode, polish.

---

## 13. Decisions log (from requirements grilling)
- Target: **naturalisation Sproochentest**; **A2 speaking / B1 listening** (corrected).
- Learner: **A1**; **English** feedback; no German/French bridge.
- Modality: **voice-first**, full spoken loop.
- Speech: **fully free/local** — uni.lu Whisper ASR + ZLS VITS TTS on the Mac.
- Brain: **Gemini free tier**, grounded + verified.
- Form factor: **local web app**; **phone access anywhere via Tailscale (HTTPS)**.
- v1 features: **conversation+correction, B1 listening drills, guided path + vocab SRS,
  adaptive profile**. Mock exam = v2.
- Correction: **gentle, after each turn**, English recasts, session summary, adjustable.
- Talk loop: **push-to-talk + visible transcripts + type fallback**, tap-word-for-English.
- Content: **hybrid** — curated official spine + Gemini infinite practice.
- Adaptivity: **smart adaptive profile**, per-skill level, SQLite.
- Timeline: **3–6 months** → lean v1 fast, iterate.
- Single-user, no login, local/private.
- Next: **spec → speech POC → build v1.**

## 14. Addendum — integration with existing LuxLearn app (2026-06-02)
The project dir was **not** greenfield: it already held **LuxLearn**, a React/Vite +
Electron PWA (475+ vocab, curriculum, lod.lu audio, SRS, exercises, gamification) with
**no AI**. Decision: the standalone vanilla UI (`app/web/`) is superseded; the Python
backend becomes the **AI engine** wired into LuxLearn. Implemented in v1:
- FastAPI serves the React build (`dist/`) as an SPA on one origin (phone-friendly).
  Dev uses a Vite proxy (`/api` → :8000).
- New **Tutor** tab/route in React (`src/pages/TutorPage.jsx`, `src/utils/aiApi.js`)
  with **Converse** + **AI Listening** modes calling the backend (TTS/ASR/Gemini).
- LuxLearn's own SRS/vocab/exercises stay as-is; the AI engine adds conversation,
  generated B1 listening, and speak-any-text TTS.
Validated: backend imports + all routes, React build compiles, FastAPI serves the SPA,
TTS/ASR endpoints return audio/transcripts. Gemini-gated features need the user's free
key in `.env` (only remaining step to a fully working conversation/listening).
```

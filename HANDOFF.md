# LuxLearn 2.0 — Project Handoff / Context Transfer

> Paste into a new chat, or open a Claude Code session in this folder (the `memory/` files + this doc
> auto-load). Companion docs: **[UPGRADE_PLAN.md](UPGRADE_PLAN.md)**, **[docs/knowledge/](docs/knowledge/)**
> (grammar/topics/exam-strategy/picture-description extracted from the owner's exam PDFs),
> **[docs/eval/EVAL_REPORT.md](docs/eval/EVAL_REPORT.md)** (20-scenario product eval), **[SPEC.md](SPEC.md)**,
> **[PRODUCTION_READINESS.md](PRODUCTION_READINESS.md)**.
> **Last updated: 2026-06-07.**

---

## 1. What this is
**LuxLearn 2.0** — a Luxembourgish-learning PWA + an AI speaking-tutor/examiner layer, built to help the owner
pass the **Sproochentest** (Luxembourg naturalisation oral test).
- **Owner:** ~A1 Luxembourgish; speaks Pashto/Urdu/English (no German/French — all explanations in English).
- **Exam reality (do NOT flip these):** **SPEAKING = A2** (topic interview + describe a picture). **LISTENING = B1**
  (audio MCQ). Purely oral. Listening (B1) is the harder bar; speaking only needs A2.

## 2. ▶ HOW TO RUN IT (current)
The full app is served by the **backend on one origin** (React build + keyed `/api` + local voice):
```bash
npm run build
HOST=0.0.0.0 PORT=8010 ./run.sh        # open http://localhost:8010   (NOT :5173)
```
- **The app currently runs on the OpenAI API.** `.env` has `BRAIN_PROVIDER=openai` + `OPENAI_API_KEY` (the owner's
  paid key). `OPENAI_MODEL=gpt-4o-mini` (bump to `gpt-4o` for quality). It may still be running on :8010 from the
  last session — `curl localhost:8010/api/health` to check; restart with the command above.
- **Brain is provider-switchable** (`BRAIN_PROVIDER` in `.env`): `gemini` (free tier, quota-limited) | `openai`
  (paid, current) | `ollama` (local gemma4:12b/qwen — free, no limits, but **weak Luxembourgish**, only for
  experiments). A ChatGPT *subscription* CANNOT be used as an API — only the OpenAI API (separate billing).
- **⚠ Port gotchas:** a *foreign* `python -m uvicorn main:app` squats on **:8000** — do NOT kill it (owner's other
  work); the Vite dev proxy points at :8000, so **the :5173 dev server has no working AI — always use :8010**.
- **Dev (UI only):** `npm run dev` (:5173). **Tests:** `npm test` (Node test runner — SRS); `python3 test/test_grounding.py`.
- **Phone:** `tailscale serve --bg 8010` (mic needs HTTPS).
- **Speech models** cached in `poc/.hf_cache` (~3 GB); venv `poc/.venv` (Python 3.12; system is 3.14, too new).

## 3. Architecture
```
Browser (React PWA, served by backend) ──/api──► FastAPI (app/backend) ──► Brain (provider switch)
                                                    │                         gemini | openai | ollama
                                                    ├─ TTS speak(): sha1 cache (app/tts_cache/)
                                                    │     ├─► fish-speech worker :8333 (default; OpenAudio
                                                    │     │    S1-mini lb fine-tune, natural prosody,
                                                    │     │    ~10s/novel sentence then cached forever)
                                                    │     └─► local ZLS VITS (instant fallback, not cached)
                                                    └─ local uni.lu Whisper ASR
```
- **TTS (2026-06-10):** worker = `app/tts_worker/fish_worker.py` (own venv `bakeoff/fish-speech/.venv`, torch 2.8, launched by `run.sh`; model `vivienhenz/fish-speech-luxembourgish`, CC-BY-NC-SA). Backend: `speech.speak()` cache→fish→VITS; `normalize_for_fish` keeps punctuation (prosody), spells numbers/dates in LB. `TTS_PROVIDER=vits` reverts. Pre-warm: `scripts/warm_tts.py`. Flashcards still use LOD human audio (never replace with TTS).
- **Frontend:** React 19 + Vite + Tailwind v4 (`@theme` design tokens) + zustand + framer-motion + react-router + lucide. PWA + Electron.
- **Backend:** FastAPI. `brain.py` (provider-switch + `_gen_gemini`/`_gen_openai`/`_gen_ollama`, all share provider-neutral `_msg` messages), `grounding.py` (deterministic German/French intrusion filter + `verified` flag), `speech.py` (TTS+ASR; `tts_normalize.py` cleans text before the lowercase-only VITS), `content.py`, `db.py` (SQLModel/SQLite), `routers/` (converse, exam, listening, vocab, progress).
- **Two data worlds:** lessons/SRS/gamification = frontend (localStorage `luxlearn_progress_v2` + `luxlearn_app`); tutor/exam/picture conversations + `ErrorItem` = backend SQLite. They share `src/data/data.json` (read-only grounding) and now `pictures.json`.

## 4. What's SHIPPED (all browser-verified this session)
- **Design system + bold Duolingo restyle** — one `@theme` token layer in `src/index.css` (killed 3 clashing palettes), primitives in `src/components/ui/` (Button/Card/ScreenHeader/StatPill/PageLoader/IconButton), restyled Home (learning path), nav, HUD, reward moments. Light/dark/mobile.
- **Persona tutor (3 roles)** — `PERSONAS` in brain.py (Strict INLL Examiner / Friendly Neighbor / Commune Receptionist), `persona` threaded through converse, register-aware; picker in `TutorPage` (`src/data/personas.js`).
- **AI Examiner mode** — `routers/exam.py` phase machine (intro→topic_qa→picture→wrap) + visible timer, `brain.exam_turn` (strict) + `exam_grade` (5 A2-criterion RUBRIC, formative), `ExamPage` + `ExamDebrief`, `/exam` route, Home entry.
- **Picture-description engine** — **75 REAL Creative-Commons photos, 5 per topic × 15 topics** in `public/pictures/<topic>/`, catalog in `app/data/pictures.json` + `src/data/pictures.json` (frontend bundles it). `TutorPage` ScenePicker is a **two-step topic→photos** picker w/ attribution; `ScaffoldGuide` coverage checklist; `brain.picture_feedback` coverage map. Exam picks a photo matching the topic. `GET /api/pictures`.
- **Exam-topic + grammar curriculum** — lesson `kind` (vocab|grammar|exam_topic) + skill `track` (foundation|grammar|exam). `src/data/grammar.json` (n-rule + adjective-agreement, **status: needs_review** → "Pending teacher review" badge), `src/data/examTopics.json` (15 topics, verbatim questions + answer→why→example scaffold + speak + `/exam` hand-off), `GrammarPage` + `/tips/:skillId` (fixed dead link), 3-track Home.
- **All lessons UNLOCKED** — `src/utils/progression.js` `isSkillUnlocked`/`isLessonUnlocked` return true (owner pref: practice any lesson any order). Completion still tracked.
- **SRS fix** — `src/utils/srs.js` (escalating ladder 10min/1d/3d/7d/14d/30d, grows on good/easy, resets on hard); `getDueCards` no longer floods new users ("All caught up!"); `test/srs.test.mjs` (`npm test`, 7 pass). Deleted dead `src/hooks/useProgress.js`.
- **TTS normalizer** — `app/backend/tts_normalize.py` (lowercase + safe punctuation + numbers→LB words + €/% + abbrevs + dates); `speech.py` uses it. `test/test_grounding.py`-style self-test inside the file.
- **Grounding filter (eval P0-2)** — `grounding.py` German/French intrusion blocklist + honest `verified`/`verify_note` flag (True only if intrusion-free AND LLM verify ran); wired into `feedback()` + converse passthrough + a TutorPage "unverified" badge. `python3 test/test_grounding.py` (12 pass).
- **Provider switch + OpenAI** — see §2. App now runs on OpenAI.

## 5. Repo map (key files; * = new this session)
```
src/  pages/ HomePage TutorPage ExamPage* GrammarPage* LessonPage ReviewPage ProfilePage SettingsPage Onboarding LessonComplete Flashcard
      components/ui/* (Button Card ScreenHeader StatPill PageLoader IconButton)  components/picture/ScaffoldGuide*  components/exam/ExamDebrief*  ExerciseRenderer
      components/exercises/ (+ConceptCard/ExamPrompt for grammar/exam_topic kinds)
      data/ data.json curriculum.json(+grammar/exam tracks) grammar.json* examTopics.json* pictures.json* personas.js* dailyGoals.js*
      utils/ srs.js* aiApi.js(provider-agnostic; bundles pictures) exerciseGenerator progression.js(unlocked) tts? 
      stores/ useProgressStore(SRS ladder) useAppStore useLessonStore   hooks/ useAchievementChecker useRewardChecker*
app/backend/  brain.py(3 providers + PERSONAS + exam_turn/exam_grade + picture_feedback) grounding.py* tts_normalize.py* config.py(BRAIN_PROVIDER/OPENAI_*/OLLAMA_*) content.py db.py speech.py main.py
              routers/ converse.py(persona+picture+verified) exam.py* listening.py vocab.py progress.py(/themes /pictures)
app/data/ themes.json(15 reconciled topics + questions[]) pictures.json* seed_vocab.json
public/pictures/<topic>/*.jpg (75)   docs/knowledge/*  docs/eval/{SCENARIOS,EVAL_REPORT}.md*
test/ srs.test.mjs* test_grounding.py*    .env(BRAIN_PROVIDER=openai + keys)  run.sh  vite.config.js
```

## 6. "Weak Spots" mistake-tracking engine — ▶ PHASE 1 SHIPPED (2026-06-07), P2 next
**P1 (tracking + summary) is built & browser-verified.** Taxonomy in `app/data/skills.json` (FIXED 20 skills:
9 grammar / 4 discourse / 2 vocab / 5 picture; each has `exam_weight`/`rubric`/`detect`/`teaches`; pronunciation
intentionally omitted — **owner: review/re-weight this taxonomy any time, it's a JSON edit, the engine is data-driven**).
Ledger = `Mistake`(events)+`SkillState`(aggregate) in db.py; lifecycle+ranking in `app/backend/skills.py`
(2 misses→weak, 3 correct→resolved, recency-decayed exam-impact priority, dismissible). Sources: lessons POST
deterministic pre-tagged observations (`/api/skills/observe`, built by `src/utils/weakSpots.js` at lesson-complete,
graded items only); converse `/feedback` = deterministic DE/FR intrusion + LLM `brain.tag_errors` onto the closed
list (verified-only); converse/exam `/end` = deterministic picture-coverage; **flashcards/review rate 'hard' →
`reportCardRating` (weakSpots.js) → vocabulary-range miss carrying the word; recovery after hard = healing rep**.
API: `GET /api/skills`, `GET /api/weak-spots`, `POST /api/weak-spots/{id}/dismiss` (`routers/weak_spots.py`).
UI: Home "Weak spots" card + `/weak-spots` screen (`WeakSpotsPage.jsx`).

**▶ P2 REMEDIATION SHIPPED (2026-06-11) — "Fix My Mistakes" + avatar + singing cards (browser-verified):**
- **Spaced schedule on SkillState**: `next_review_at` (+`reopen_count`) via `_ensure_columns` migration; miss→due
  NOW, correct→24h/72h/168h ladder (skills.py `REVIEW_LADDER_HOURS`), 3 streak→resolved, recurrence reopens
  preserving history. `due_weak_spots()/due_count()/session_recap()` in skills.py.
- **`routers/fix.py`** (`/api/fix/start|attempt|end|due`): builds 5-8 due items from recorded mistakes —
  deterministic kinds `recall_correction` (gender-article slips require the article!), `translate_to_lb`,
  `no_intrusion`, `register_prompt`, `connector_prompt`, `structure_prompt` (transparent heuristics), and
  `picture_prompt` (LLM coverage, VERIFIED-only — unverifiable → ungraded `None`, never recorded). Answers
  redacted from client items (incl. notes that quote the correction); choices step offered only after a failed
  retry and never counts as a healing rep; FIRST graded attempt per skill per session recorded, retries practice
  only. Session state in SessionLog(kind="fix").exam_state JSON (survives restarts).
  Tests: `poc/.venv/bin/python test/test_fix_mistakes.py` (53 checks, scratch DB, full brief lifecycle).
- **Avatar "Lëtzi"** (`src/components/avatar/TutorAvatar.jsx`): illustrated SVG lion, moods
  greeting/listening/thinking/correcting/encouraging/celebrating/neutral; CSS bob+blink, reduced-motion safe.
  Used in FixMistakesPage, Home card, tutor recap, singing pages. Exam stays avatar-free/neutral.
- **`/fix-mistakes`** (`FixMistakesPage.jsx`): why-chip per item, typed+mic (ASR→editable draft) answers, gentle
  "You said X → say Y" + mandatory retry, MC easier step, recap (independent/with-help/missed/improving/resolved/
  next due) + XP. Home weak-spots card becomes "Fix my mistakes (N due)" when due>0; WeakSpots screen gets a
  "Fix now" CTA + improving badges.
- **Conversation adaptation**: converse `/start` picks 1-2 due spots (`_session_focus`, stored in the session's
  exam_state JSON) → brain.reply `focus` rule ("create ONE natural opening, don't announce"); UI shows a
  "Today's focus" chip. Mock exam NEVER adapts. converse/exam `/end` now return `recap` (1-3 session mistakes +
  recurring flags + fix_due_count) → TutorPage RecapCard + ExamDebrief "From this exam" (post-grade only).
- **Singing flashcards (Feature 2 pilot)**: `src/data/singingCards.json` — 24 Chapter-6 cards (verbs/nouns/
  phrases), A1 sentences (7 verbatim-LOD `lod:true`), emoji action scenes + alt text, balanced song/spoken A/B
  `condition`, ALL `needs_review`. `scripts/make_songs.py` (poc venv) = fish-TTS → librosa onset slices →
  ±5-semitone melody pitch-shift → repeat to 4-8s → `public/songs/*.wav` (24 generated, 12MB; copied to dist).
  `/sing` (`SingingPage.jsx`): see→hear (target highlighted)→sing along→remove support→typed recall→retype-to-fix;
  misses → SRS 'hard' + vocabulary-range observation (same ledger); spoken fallback when a clip is missing
  (LOD if `lod:true` else `/api/tts`); music-off toggle; local A/B stats (`useSingingStore`, 24h/7d first-attempt
  recall per condition). Tests: `test/singing.test.mjs` in `npm test` (pack integrity + clip presence).
  **Next per brief: native review of the 24 sentences/clips, then run the 7-day learning-verification loops.**

Grilled out with the owner on 2026-06-07; **6 decisions locked** (full detail in `memory/upgrade-plan-decisions.md`):
1. **Skill-TAG** each mistake (not a raw list). 2. **FIXED taxonomy** (~20 skills from grammar.md + A2 rubric +
picture buckets + connectors/register; each has `exam_weight` + a `teaches` pointer). 3. **Unified ledger in
backend SQLite** — evolve `ErrorItem` → `Mistake` (events) + `SkillState` (aggregate); **lessons POST pre-tagged
mistakes** (they know their own skill; queue-and-sync). 4. **Summary ranked by exam-impact priority**
(freq×recency×exam_weight − improvement) → "Weak spots" Home card + screen. 5. **Remediation = generated "Fix your
weak spots" drill** (targeted exercises + weak-spot-aware tutor/examiner prompt + picture round on missed buckets);
Home card + auto-offer after sessions. 6. **Conservative + self-healing lifecycle** (recurrence-gated promotion,
VERIFIED-only via the grounding flag, auto-resolve after ~3 correct reps, decay, dismissible).
Tagging: lessons + picture-coverage = deterministic (reliable); spoken/exam = LLM maps to the closed list + verified-only.
**P1 (tracking + summary) is now SHIPPED — see the top of this section. P2 (remediation drill) is the remaining build.**

## 7. Eval status + open items (docs/eval/EVAL_REPORT.md)
20-scenario product eval, **4.0/5, pass 13 / partial 4 / blocked 2 / fail 0**. Strong on the exam-simulation spine.
Open: **S12 (grading calibration) + S13 (picture coverage) still live-blocked** — were Gemini free-tier quota; **now
re-runnable on OpenAI (no quota)** — quick win. **Native-language checklist (§7)** of LB items needing a teacher's
sign-off (esp. grammar.json + the 3 thin topics; likely typo `schneiegy`→`schneieg`). P1 grammar/exam-topic content
shipped (closing S5/S16). Operational note: the :5173 proxy → :8000 issue (use :8010).

## 8. Non-obvious traps (save hours)
1. **A2 speaking / B1 listening** — quoted reversed everywhere; don't flip.
2. **Use :8010 (backend-served), not :5173** — the dev proxy points at the foreign :8000.
3. **Low-resource Luxembourgish** — even strong models err on genders/endings. grammar.json + examTopics + the
   3 thin topics (Moud&Kleeder, Sproochen, thin Sport/Wunnen) need NATIVE sign-off; they carry `needs_review`.
4. **VITS TTS is lowercase-only** — always route text through `tts_normalize.normalize_for_tts`. ZLS is a Coqui
   checkpoint (not HF); `transformers>=4.57,<5`; needs torchaudio+torchcodec.
5. **Stray secret:** owner's OpenAI key also sits in `~/.env` (TextEdit mis-save) — offered to delete, awaiting OK.
6. **Verification-loop method** — for each change write a deterministic test AND/OR drive the built app in a browser
   (screenshot, check console). Keep doing this. Workflows (multi-agent) are opted-in for big builds.
9. Memory files auto-load: `memory/MEMORY.md`, `upgrade-plan-decisions.md` (the live project state), `luxembourgish-tutor-project.md`, `grill-me-meaning.md`.

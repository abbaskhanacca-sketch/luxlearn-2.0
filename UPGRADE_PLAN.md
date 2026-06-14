# LuxLearn 2.0 — Upgrade Plan

**Author:** Lead architect, grounded in `docs/knowledge/` (grammar, topics, exam-strategy, picture-description, a1-course) + app maps (map-tutor, map-ui, map-content).
**Date:** 2026-06-06.

## Exam reality this plan serves
- **SPEAKING = A2.** Two parts: (1) a **topic interview** drawn from the 15 Module-4 topics (formal *Dir/Iech*, answer→why→example, no one-word answers), and (2) a **picture-description** round.
- **LISTENING = B1** (already shipped as `ListeningView`; not the focus here).
- The four workstreams below turn the existing decoupled `converse` flow + single-voice TTS + Gemini brain into an exam-faithful trainer without rebuilding the transport layer.

## Cross-cutting constraints (apply to every workstream)
- **Single male, lowercase-only VITS voice** (`speech.py`, `tts(sent.lower())`). Persona/examiner/character is conveyed by **register + wording, never timbre**. Only client variation is `playbackRate` (1 / 0.7). No per-role voices — do not promise them.
- **Low-resource correctness.** Never invent LB words. All new model output must route through `brain._generate()` and be grounded: corrections via `content.trusted_word_list()` (lod.lu/`data.json`), and curated question banks/expected-points stored as **hand-verified data** rather than generated live wherever the exam content is fixed. Spelling must follow the canonical orthography flagged in `a1-course.md`/`grammar.md` (the machine transcriptions are phonetic — do not seed data from them).
- **Gemini free-tier 503s** (`BrainBusy`). Every new endpoint must degrade with the existing keep-message-and-retry UX; graded/scored screens must not lose a session on a transient 503.
- **Mobile/notch.** New fixed/sticky UI must respect `safe-area-inset-bottom` (the current Tutor composer `sticky bottom-16` bug must not be reproduced in exam/persona/picture screens).
- **Mode registration.** Every new `mode` must be added to `REGISTER_BY_MODE` in `converse.py` (unknown modes silently fall back to `interview`).

---

# Workstream 1 — AI EXAMINER MODE (mock Sproochentest)

### Goal
A timed, end-to-end mock of the real A2 oral exam: **Part A** topic interview (examiner picks a topic, asks from a curated question bank with follow-up probes, candidate speaks under a visible clock), **Part B** a picture-description round, then a **scored debrief mapped to A2 criteria** (fluency, vocabulary range, grammar/accuracy, interaction, pronunciation-from-transcript) with a pass / borderline / fail verdict. Live correction is **suppressed during** the exam and revealed only at debrief — mirroring real conditions.

### Concrete implementation
**Backend (new router, keep `converse.py` clean — recommended in map-tutor §6b):**
- **New `app/backend/routers/exam.py`** with `POST /api/exam/{start,turn,end}`, mirroring the converse contract plus exam state:
  - `start` → `{topic_id?, picture_id?}`; opens a `SessionLog(kind="exam")`, picks a topic, returns examiner greeting + first question + a `phase` field (`intro → topic_qa → picture → wrap`) and a server-side `deadline_ts` per phase.
  - `turn` → `{session_id, text}`; advances the phase machine (question budget per phase), returns next examiner question/probe + current `phase`/time remaining. **No live feedback returned.**
  - `end` → runs grading, returns the rubric blob + verdict.
- **`app/backend/brain.py`** — add two methods, both through `_generate()`:
  - `exam_turn(history, topic, phase, picture_ctx?)` — **Strict INLL examiner** persona: formal *Dir*, neutral, terse, *no* starter phrases or hand-holding (explicitly the opposite of `_BASE`'s "offer a starter phrase"). Asks one question, uses the reused probes from `topics.md` (*Firwat? / Wéi oft? / Mat wiem? / Säit wéini? / Beschreift…!*).
  - `exam_grade(transcript, errors, topic, picture_coverage)` — returns per-criterion A2 bands + overall `pass|borderline|fail` + 3 concrete "to reach A2" actions. Grades against the A2 descriptors and the answer→why→example expectation from `exam-strategy.md`.
- **`app/backend/content.py`** — add `theme_questions(topic_id)` reading the curated bank (see Workstream-shared data below); `exam.py` samples 4–6 questions per topic so the LLM is grounded in vetted questions, not free generation.
- **`app/backend/db.py`** — `SessionLog.kind` (nullable, default `"converse"`) + an `exam_result` JSON/text column; reuse existing `Turn` and `ErrorItem` accumulation for the debrief.
- **`app/backend/config.py`** — `EXAM_PHASE_SECONDS` (e.g. topic 5 min, picture 5 min, matching the real 2×5).

**Frontend:**
- **`src/utils/aiApi.js`** — add `ai.examStart/examTurn/examEnd`.
- **New `src/pages/ExamPage.jsx`** (or a third `Seg` in `TutorPage.jsx`): an examiner header card (name/avatar — static art, NOT a second voice), a **visible countdown timer** per phase, the existing `Message` chat loop and mic→editable-draft composer reused verbatim, and a phase indicator. Suppress the amber correction bubble while `kind==="exam"`.
- **New `src/components/exam/ExamDebrief.jsx`** — renders `exam_grade` as a **rubric card** (criterion rows with A2 band chips + verdict banner + the 3 action items), replacing today's raw `whitespace-pre-wrap` debrief.
- **`src/router.jsx`** — route `/exam` (under `AppLayout`); optionally a Home entry "Take a mock exam."

### Grounding in knowledge files
- Question content + reused follow-up probes + formal *Dir/Iech* conventions: `topics.md` (15 topics, verbatim examiner questions, examiner conventions header).
- Scoring dimensions and the answer→why→example expectation, "don't ramble / no one-word answers / keep going until stopped": `exam-strategy.md` (§1 Top-10, §2 question types).
- Picture round structure + expected coverage: `picture-description.md` (scaffold + checklist).
- A2 target is fixed (`config.TARGET_SPEAKING`), confirmed in map-tutor.

### Effort: **L** (new router + 2 brain methods + phase machine + grading UI + timer).

### Key risks
- **Grading reliability (low-resource + LLM judgment).** A2 banding from a transcript is subjective and Gemini may be inconsistent. *Mitigation:* constrain `exam_grade` to a tight rubric with explicit anchors, temperature low, and treat the verdict as *formative* ("practice estimate", not official). Never claim INLL-official scoring.
- **ASR mishearing skews grades.** Whisper errors on low-resource LB could be marked as the learner's mistakes. *Mitigation:* keep the editable-draft confirm step; instruct `exam_grade` (as `_BASE` already does) to treat odd tokens as possible ASR artifacts, and grade content/structure over orthography.
- **503 mid-exam.** *Mitigation:* persist every turn server-side; on 503 keep the timer paused and offer retry; never drop the session.
- **Single voice** means the "strict examiner" sounds identical to the friendly tutor — acceptable, character comes from terse formal wording.

### Acceptance criteria + verification
- AC1: Starting an exam returns a formal *Dir* greeting + first question from the curated bank for the chosen topic; timer counts down.
- AC2: During the exam, **no correction bubbles** appear; phases advance intro→topic_qa→picture→wrap on the question budget/timer.
- AC3: `end` returns a 5-criterion rubric + pass/borderline/fail + 3 actions; debrief renders as a card.
- AC4: A forced `BrainBusy`/503 on a turn keeps the message and timer state, offers retry, loses nothing.
- **Verify (unit):** pytest on `exam.py` phase machine (budget exhaustion → phase change), `theme_questions()` returns ≥4 vetted Qs/topic, `exam_grade` JSON schema validates. **Verify (built-app browser, project verification loop):** build, run, drive a full mock in the browser preview; screenshot the timer, the no-correction interview, and the debrief rubric; confirm the 503 retry path.

---

# Workstream 2 — "ALIVE & UNPREDICTABLE" PERSONA TUTOR

### Goal
Eight role modes that make practice feel like real Luxembourg life — **Friendly neighbor, Strict INLL examiner, Funny colleague at lunch, Commune receptionist, Parent at the school gate, Café owner, Bus driver, Doctor's receptionist** — each with its own register, goal, and a short scenario, so the learner rehearses spontaneous, emotionally-engaging exchanges (not scripted Q&A). This is the "natural, but practise" tip from `exam-strategy.md` made concrete.

### Concrete implementation
**This is a roleplay sub-flavor, not new plumbing (map-tutor §6a).**
- **`app/backend/brain.py`** — add a `PERSONAS` dict `{id: {label, register, persona_rule, scenario_opener}}`. `persona_rule` = character + setting + goal + emotional tone (e.g. café owner is warm/chatty *du*; commune receptionist is brisk/formal *Dir*; bus driver is terse *du*; strict examiner reuses Workstream-1 voice). Accept optional `persona` in `reply()`/`opening()`; append `persona_rule` after the `roleplay` `mode_rule`. Map register per persona to *Dir* vs *du* (examiner/commune/doctor-reception → `formal`; neighbor/colleague/café/bus/school-gate → `informal`/`context`).
- **`app/backend/routers/converse.py`** — add `persona: str|None` to `StartReq`; persist it (new nullable `SessionLog.persona` column in `db.py`, or ride on existing `mode`/`theme`); thread through `start`/`turn`/`feedback` so every turn stays in character; `_register()` defers to the persona's register. **No new endpoints, no TTS change.**
- **`src/utils/aiApi.js`** — `converseStart(mode, theme_id, persona)`.
- **`src/pages/TutorPage.jsx`** — a **persona picker** shown when `convMode === "roleplay"`: a grid of persona cards (icon + label + one-line scenario), pass `persona` into `ai.converseStart`. Keep the existing chat loop, mic, Help/Repeat/Slower.
- **New `src/data/personas.js`** (frontend labels/icons/scenario blurbs) mirroring the backend `PERSONAS` ids so UI and brain stay in sync.

### Grounding in knowledge files
- Persona settings map directly to topics: Doctor's receptionist↔`Gesondheet`, Commune receptionist↔`Wunnen`/admin, Bus driver↔`Transportmëttelen`, Café owner↔`Hobbyen`/`Iessen`, Parent at school gate↔`Famill`/`Sozial Kontakter`, Café/colleague↔`Sozial Kontakter` — all from `topics.md` vocabulary so the persona can stay grounded in vetted words.
- Register split (*Dir* formal vs *du* informal) and "no inversion after an/oder/mee/awer", block-phrases for natural speech: `exam-strategy.md` §3 + grammar note; `grammar.md` (pronouns, formal/informal).
- "Strict INLL examiner" persona is **shared with Workstream 1** (single source of truth for the examiner character).

### Effort: **S–M** (one dict + one optional arg + one nullable column + a picker grid; no new endpoints/TTS).

### Key risks
- **Single voice undercuts "8 distinct characters."** *Mitigation:* lean hard on wording, register, name/avatar art, and scenario framing; set expectations in copy ("voice is the same; the character changes how they talk").
- **Persona drift / low-resource correctness.** A chatty persona may tempt the LLM to invent slang. *Mitigation:* keep `_BASE`'s "LOD-only, never invent words" on top of every persona; `verify()` grounding still gates corrections; keep persona output short and lowercase-friendly for TTS.
- **Scope creep.** Eight personas × scenarios is a lot of prompt authoring. *Mitigation:* ship 3 first (see Open Decisions), reuse one `persona_rule` template.

### Acceptance criteria + verification
- AC1: Selecting a persona in roleplay starts a session whose opener matches the scenario and correct register (formal personas use *Dir*, informal use *du*).
- AC2: Persona persists across turns (turn 5 is still in character) and survives a page of conversation.
- AC3: Corrections still appear (this is practice, not exam) and remain LOD-grounded.
- **Verify (unit):** pytest that each `PERSONAS[id].register` is valid and present in `REGISTER_BY_MODE` resolution; that `start` echoes the persona; snapshot the assembled system prompt contains the persona_rule. **Verify (browser):** run the app, pick "Café owner" and "Commune receptionist", confirm tone/register differ and stay consistent over ~5 turns; screenshot.

---

# Workstream 3 — PICTURE-DESCRIPTION ENGINE

### Goal
A polished module that **teaches the reusable scaffold** (*Ech gesinn… / Op der Foto gesinn ech… / Et gëtt… / D'Leit sinn… / Ech mengen, datt… / Vläicht… / Ech fannen…*) over real images, with guided structure (overview → where → weather → activities → describe individuals → speculate/opinion) and feedback on **coverage** of the checklist, not just correctness. The backbone (`mode:"picture"`, formal register) already exists in the brain and is **only disabled in the UI**.

### Concrete implementation
**Image source (decide first — see Open Decisions):** ship a small bundled set of B1/A2-style scene images.
- **New `app/data/pictures.json`** keyed by id: `{id, file, title_en, scene_tags, expected_points[]}` where `expected_points[]` are the vetted things a strong answer covers (people, setting, weather, ≥2 prepositions of place, ≥1 speculation, opinion) — straight from `picture-description.md`. Images live in `public/pictures/` (frontend-served) or `app/static/`.
- **`app/backend/routers/converse.py`** — accept `mode:"picture"` (already in `REGISTER_BY_MODE`) + a `picture_id` in `StartReq`; inject the picture's scene context + `expected_points` into the opening so the existing `picture` `mode_rule` has a concrete anchor.
- **`app/backend/brain.py`** — keep `mode_rule["picture"]`; add `picture_feedback(transcript, expected_points)` (through `_generate()`) returning **checklist coverage** (which scaffold sections + buckets the learner hit/missed) + 2 targeted next-sentence suggestions in LB with EN gloss. Reuse `verify()` grounding.
- **Frontend:**
  - **`src/pages/TutorPage.jsx`** — **enable the third `MODES` entry** (remove the disabled "Picture (soon)" stub at ~L212), render the **image above the chat loop**, keep the same turn/feedback loop, mic, Repeat/Slower.
  - **New `src/components/picture/ScaffoldGuide.jsx`** — a collapsible scaffold cheat-sheet (the 7-step speaking order + the function→LB phrase table from `picture-description.md`) shown beside/under the image, plus a **coverage checklist** that ticks sections as the learner addresses them (driven by `picture_feedback`).
  - Optional path-app exercise later: a `picture_describe` exercise type (builder in `exerciseGenerator.js` + `ExerciseRenderer` case) reusing `SpeakExercise`'s non-punitive ASR pattern — deferred; the tutor-mode version ships first.

### Grounding in knowledge files
- Entire scaffold, the 7-step order, the 8 vocab buckets (places/people/clothing/actions/prepositions/weather/emotions/time), worked sample scenes, and "what examiners value" (checklist coverage, varied prepositions, speculation, vocab breadth): `picture-description.md` — this is the spec for `expected_points`, `ScaffoldGuide`, and `picture_feedback`.
- Formal *Dir* register for the examiner-style picture round: `topics.md` conventions + existing `REGISTER_BY_MODE` (`picture:formal`).

### Effort: **M** (image set + `pictures.json` + 1 brain method + enable mode + scaffold/coverage UI). The plumbing exists; the work is content + UI.

### Key risks
- **Image sourcing/licensing.** Need rights-clear, exam-representative images. *Mitigation:* source a dozen CC0/owned photos, or generate — decide in Open Decisions; start with ~6.
- **Low-resource feedback drift.** `picture_feedback` could hallucinate LB. *Mitigation:* feedback is **coverage-oriented** (did they mention weather? a preposition? a guess?) rather than free correction; LB suggestions still pass `verify()`; expected_points are hand-authored.
- **No official rubric exists** (flagged in `picture-description.md`). *Mitigation:* feedback teaches the documented scaffold and is framed as practice, not scoring; reuse the A2 picture criteria from Workstream 1's grader where a score is wanted.
- **Mobile:** image + chat + scaffold must fit small screens without the composer overlapping the tab bar (respect safe-area).

### Acceptance criteria + verification
- AC1: Picture mode is selectable; an image renders above the chat; the examiner opens in formal *Dir* asking the learner to describe it.
- AC2: The `ScaffoldGuide` shows the LB scaffold phrases; the coverage checklist ticks sections as the learner covers them.
- AC3: `picture_feedback` reports covered vs missing checklist items + 2 LB next-sentence suggestions, all LOD-grounded.
- **Verify (unit):** pytest `pictures.json` schema + each entry has ≥5 `expected_points`; `picture_feedback` returns coverage keys matching the scaffold sections. **Verify (browser):** run app, open Picture mode, describe a bundled image by voice, confirm image renders, scaffold shows, coverage ticks, feedback names a missing section; screenshot on mobile viewport to confirm no tab-bar overlap.

---

# Workstream 4 — UI-EXPERIENCE OVERHAUL

### Goal
Make the app feel polished, game-like, and "alive," and give the new exam/persona/picture surfaces first-class UX — grounded in `map-ui.md`'s prioritized backlog. Two tracks: **(4a) foundation** (design tokens + shared primitives) that unblocks a cohesive look, and **(4b) game-feel + exam screens**.

### Concrete implementation
**4a — Foundation (P0 in map-ui):**
- **`src/index.css`** — unify the **three disjoint palettes** (`#007AFF` orphaned tokens vs `#3B82F6` blue/indigo in JSX vs `#58CC02` Duolingo curriculum) into a single **Tailwind v4 `@theme`** token layer (brand color, spacing, radius, shadow, **type scale** to kill one-off `text-[15px]/[11px]`). Refactor hardcoded utilities to tokens.
- **New `src/components/ui/`** shared primitives to kill duplication: **`ScreenHeader`** (frosted sticky header is copy-pasted in 5 pages — must apply `safe-area`), **`Button`/`IconButton`**, **`StatPill`** (streak/hearts/gems), **`Card`**. Dedupe the `ExerciseRenderer` switch (LessonPage + ReviewPage) and the `DAILY_GOALS` array (Onboarding + Settings).
- **`index.html` + manifest** — fix `theme-color` mismatch (`#ffffff` vs `#3B82F6`), add dark-mode theme-color.

**4b — Game-feel + exam screens (P1 in map-ui):**
- **`src/pages/HomePage.jsx`** — animate the hearts/streak/gems HUD (pop/bounce on change, real gem asset instead of `💎`); richer skill cards/rings (mount-fill animation, "next lesson" emphasis, completed-skill celebration). Add an **"Exam" / "Practice with people" entry** surfacing Workstreams 1–2.
- **Reward moments** — extend confetti/sound beyond lesson-complete to streak milestones, achievement unlock (current `AchievementToast` is bare), daily-goal-reached; add a micro-animation on correct answers in `ExerciseFeedback`. Sound stays Web-Audio-synth (`soundEffects.js`).
- **Empty/loading states** — illustrate `PageLoader`, Tutor empty chat, Review empty state.
- **Exam/persona/picture screens** get the new primitives: examiner header card + timer (Workstream 1), persona grid (Workstream 2), image+scaffold layout (Workstream 3), all using the unified tokens.
- **Mobile/notch fix** — the Tutor composer `sticky bottom-16` overlaps `BottomTabBar` on notched devices: switch to safe-area-aware bottom inset; audit all new fixed overlays.
- **Accessibility pass** — 44px touch targets (many pills are `py-1.5`/`w-9 h-9 ≈36px`), contrast on `gray-400`/`text-blue-100`, optional `prefers-color-scheme` auto-dark.

### Grounding in knowledge files
- Entire backlog, file/line locations, the three-palette problem, the disabled picture stub, the plain examiner chat, the notch bug, and the a11y gaps: `map-ui.md` §1, §4 (P0–P3). This workstream is a direct execution of that map.

### Effort: **M** (4a) + **M–L** (4b, depending on redesign boldness — see Open Decisions).

### Key risks
- **Token refactor churn.** Unifying palettes touches many files; risk of visual regressions. *Mitigation:* land `@theme` tokens first, refactor page-by-page behind the same render, screenshot-diff each page.
- **Motion vs reduce-motion / perf on mobile.** *Mitigation:* keep `<MotionConfig reducedMotion="user">`; prefer transform/opacity animations; throttle confetti.
- **Scope.** A bold redesign can balloon. *Mitigation:* gate boldness in Open Decisions; 4a is mandatory, 4b is incremental.

### Acceptance criteria + verification
- AC1: A single brand token set exists in `@theme`; no page hardcodes the old conflicting hexes for brand color; `theme-color` matches across `index.html`/manifest/dark.
- AC2: `ScreenHeader`/`Button`/`StatPill`/`Card` are used by ≥3 pages each; `ExerciseRenderer`/`DAILY_GOALS` exist once.
- AC3: HUD counters animate on change; at least 2 new reward moments fire; Tutor composer no longer overlaps the tab bar on a notched viewport.
- **Verify (unit):** lint/build clean; a grep check that the old orphaned `#007AFF`/duplicate switch are gone. **Verify (browser):** run the built app, screenshot Home (HUD animation), an exercise reward, and the Tutor composer on an iPhone-notch viewport (no overlap); toggle dark mode and confirm token consistency.

---

# Shared data work (used by Workstreams 1–3)

A curated, **hand-verified question bank + topic reconciliation** is the spine of exam/persona/picture grounding. Do it once, early.
- **Reconcile `app/data/themes.json` (14 entries) with the 15 Module-4 topics** in `topics.md`. The current themes don't cleanly match: there's no dedicated *Kaddoen* (Gifts) or *Sozial Kontakter* (Social contacts) theme, *Sproochen* (Languages) is folded into `education`, and ids/titles differ. Add the missing topics and align titles to the official LB names.
- **Add a `questions[]` bank per theme** (replacing/augmenting the unused `prompts[]`): `{lb, en, follow_ups[]}`, seeded **verbatim** from `topics.md` (11 topics are fully captured; **flag the 3 gaps — Topic 5 Moud & Kleeder (empty), Topic 8 Sproochen (mis-filed = Reesen dup), and thin Topics 7 Sport / 12 Wunnen** — as needing real source material before they're exam-trustworthy).
- **`content.py`** — `theme_questions(id)` helper (map-content §4c) consumed by `exam.py` and persona/picture grounding.
- Optional `GET /api/themes/{id}/questions` for a front-end "examiner questions" browse/practice list.
- Confirm/add the **`GET /api/themes` route** (map-tutor §3 gap — the UI already calls it but no route was found).

---

# (A) Recommended build sequence

1. **Shared data + foundation, in parallel.**
   - **Workstream 4a** (design tokens + shared primitives + `ScreenHeader`/notch fix) — unblocks every new screen's look.
   - **Shared data work** (themes↔15-topics reconciliation, `questions[]` bank, `theme_questions()`, confirm `/api/themes`) — unblocks Workstreams 1–3 grounding.
   - *No dependency between these two; do them first/together.*
2. **Workstream 2 — Persona Tutor (S–M).** Lowest-risk feature, no new endpoints/TTS, and it **produces the "Strict INLL examiner" persona** that Workstream 1 reuses. Ship 3 personas first.
3. **Workstream 3 — Picture-Description Engine (M).** Brain backbone already exists; needs the image set + `pictures.json` + scaffold UI. Independent of Workstream 1 but **shares the picture round** with it — build the standalone trainer first, then Workstream 1 reuses the picture assets/feedback.
4. **Workstream 1 — AI Examiner Mode (L).** Built last because it **composes** the others: reuses the examiner persona (2), the picture round + `expected_points` (3), the question bank (shared data), and the exam screens use the primitives (4a). Adds the phase machine, timer, grading, and debrief.
5. **Workstream 4b — Game-feel polish (M–L), incremental throughout.** Reward moments, HUD animation, illustrated empty states, a11y. Layer in as each feature lands so the new surfaces ship already-polished.

**Dependency summary:** 4a + shared-data → 2 → 3 → 1; 4b runs alongside from step 2 onward. Critical path to a usable mock exam: shared-data → persona examiner → picture round → exam phase machine.

# (B) Open decisions for the owner

1. **How many personas to ship first?** Recommend **3** (Strict INLL examiner — reused by the exam; Friendly neighbor; Commune receptionist — covers formal + informal + admin) then add the other 5. Or commit to all 8 up front (more prompt-authoring, more QA).
2. **Picture-description images — source locally vs generate?** Options: (a) curate ~6–12 rights-clear/CC0 real photos (most exam-realistic, sourcing effort); (b) AI-generate scenes (fast, controllable, but must look like the real exam and be checked for artifacts); (c) start with the worked scenes already described in `picture-description.md` (bus stop, café terrace, supermarket, birthday, living room, market) as the target scene list. Recommend (c)-as-spec + (a) for the actual files.
3. **How bold is the UI redesign?** (a) **Token-unify + polish** the current look (lower risk, recommended) vs (b) a **full Duolingo-style learning-path** restyle of Home. 4a is mandatory either way; the question is how far 4b goes.
4. **Fill the 3 content gaps now or later?** Topics **5 Moud & Kleeder** (empty), **8 Sproochen** (mis-filed), and thin **7 Sport / 12 Wunnen** lack trusted source material. Decide whether to (a) source/transcribe the existing folder media before exposing those topics in the exam, or (b) ship the 11 solid topics first and mark the rest "coming soon."
5. **Is the examiner score "formative only"?** Recommend explicitly framing `exam_grade` as a practice estimate (not INLL-official) to avoid over-promising on LLM-judged A2 banding. Confirm the desired verdict granularity (pass/borderline/fail vs per-criterion bands vs a single %).
6. **Exam timing fidelity.** Match the real 2×5 min exactly, or offer a "short mock" (e.g. 2×2 min) for quick daily practice? Recommend both, configurable via `EXAM_PHASE_SECONDS`.

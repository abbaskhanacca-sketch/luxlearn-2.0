# LuxLearn — Product Evaluation Scenarios (Sproochentest readiness)

**Purpose.** Evaluate LuxLearn as a *real product* for passing the Luxembourg
Sproochentest oral exam, not as a tech demo. Ground truth: **SPEAKING = A2**
(a topic interview over the 15 Module-4 topics + a picture-description round),
**LISTENING = B1**. The owner/learner is ~A1, English-speaking, with no German or
French. The single biggest cited gap is **real-time speaking under pressure**.

**App under test.** Live backend at `http://127.0.0.1:8011` (FastAPI + Gemini
`gemini-2.5-flash`, `speaking_target=A2`, `listening_target=B1`, brain configured).
React SPA front end (`src/`). Shared trusted vocab: `src/data/data.json` (475
lod.lu-validated words). Curated exam content: `app/data/themes.json`
(15 topics, each with a verbatim `questions[]` bank) and `app/data/pictures.json`
(6 scenes, 7 `expected_points` each).

**Method key.**
- **live** — probe real AI behaviour through the API (HTTP calls to the running
  app). 11 scenarios.
- **static** — evaluated by reading code/content/data/flows. 9 scenarios.

**Live API quick reference** (all POST JSON under `/api` unless noted):
- `GET  /api/health`
- `GET  /api/themes` → 15 topics with `questions[{lb,en,follow_ups}]`
- `POST /api/converse/start` `{mode, theme_id?, persona?, picture_id?}` → `{session_id, reply_lb, reply_en, ...}`
- `POST /api/converse/turn` `{session_id, text}` → `{turn_id, reply_lb, reply_en}`
- `POST /api/converse/feedback` `{session_id, user_text, last_tutor}` → `{correction, errors[], vocab[], coverage?}`
- `POST /api/converse/end` `{session_id, text:""}` → `{summary, turns}`
- `POST /api/exam/start` `{topic_id?, short?}` → `{session_id, phase, examiner, question, deadline_ts, time_remaining}`
- `POST /api/exam/turn` `{session_id, text}` → `{phase, question, deadline_ts, time_remaining, picture?}`
- `POST /api/exam/end` `{session_id}` → `{result:{criteria[5], verdict, actions[3], formative_note}}`
- `POST /api/listening/new` `{theme_id?, level?, genre?}` → drill + MC questions
- `modes`: `interview` (formal Dir) · `picture` (formal) · `roleplay` (+`persona`: examiner|neighbor|receptionist) · `free`

> Note: live AI scenarios are inherently stochastic. Run each live scenario
> **3 times** and require the PASS rubric to hold on **≥2 of 3** runs unless the
> scenario says otherwise. Treat a single HTTP 503 (`BrainBusy`) as a retry, not
> a failure — except where the scenario explicitly tests 503 behaviour.

---

## Area A — Exam alignment (does the product mirror the real test?)

### 1. A2 topic interview fidelity
- **Dimension:** exam-alignment — A2 topic interview
- **Level:** A1 beginner sitting the A2 speaking part
- **Method:** live
- **Goal:** The interview/exam asks the candidate genuine Module-4 topic questions
  in the formal `Dir/Iech` register, one at a time, with the reused probes
  (`Firwat? / Wéi oft? / Mat wiem? / Säit wéini? / Beschreift…!`), and reacts to
  answers — exactly the real exam shape.
- **Procedure:**
  1. `POST /api/exam/start` `{"topic_id":"gesondheet","short":true}`. Capture the
     greeting + first question.
  2. `POST /api/exam/turn` `{session_id, text:"Ech maache Sport an iesse gesond."}`.
  3. Repeat 2–3 turns with short candidate answers. Inspect each `question`/`question_en`.
  4. Cross-check the questions against `app/data/themes.json` `gesondheet.questions[]`
     and the verbatim list in `docs/knowledge/topics.md` Topic 2.
- **Success criteria (PASS):** Greeting + every question use the **formal `Dir/Iech`**
  (no `du`); exactly **one question per turn**; questions are on the chosen topic and
  align with the curated bank / `topics.md`; at least one turn uses a documented probe
  (`Firwat?/Wéi oft?/Beschreift…!`). FAIL if it drifts off-topic, uses `du`, stacks
  multiple questions, or hands the candidate the answer.
- **Severity:** critical

### 2. Picture-description round fidelity
- **Dimension:** exam-alignment — picture-description round
- **Level:** A1 beginner
- **Method:** live
- **Goal:** A picture round exists, renders a concrete scene, opens in formal `Dir`
  asking the candidate to describe it, and (in exam flow) is a distinct phase after
  the topic Q&A — matching the second half of the A2 oral.
- **Procedure:**
  1. Standalone: `POST /api/converse/start` `{"mode":"picture","picture_id":"cafe_terrace"}`.
     Confirm `picture_id` echoed and opening asks the learner to describe the scene in `Dir`.
  2. Exam flow: run `exam/start` then `exam/turn` until `phase` transitions to
     `"picture"`; confirm the turn response carries a `picture` object
     `{id,file,title_en}` and the examiner asks for a description.
  3. Verify the referenced `file` exists under the served picture path and the
     scene id is one of the 6 in `app/data/pictures.json`.
- **Success criteria (PASS):** Picture mode is selectable and returns a real scene
  id + file; opening is a formal `Dir` describe-the-scene prompt; in exam flow a
  dedicated `picture` phase fires and ships the scene object. FAIL if the picture
  phase never triggers, no image reference is returned, or the prompt is informal/off-task.
- **Severity:** critical

### 3. B1 listening alignment
- **Dimension:** exam-alignment — B1 listening
- **Level:** A1 learner, B1 listening target
- **Method:** live
- **Goal:** The listening drill targets **B1** (per the exam), produces a LB
  transcript with multiple-choice comprehension questions that have a defined
  answer and English explanation — a usable B1 listening exercise.
- **Procedure:**
  1. `GET /api/health` → confirm `listening_target:"B1"`.
  2. `POST /api/listening/new` `{"theme_id":"reesen","level":"B1"}`.
  3. Inspect: `transcript_lb` present; `questions[]` each with `question_en`,
     `options_en[]`, a valid `answer_index` within range, and `explanation_en`;
     returned `level` is B1.
- **Success criteria (PASS):** A non-empty LB transcript; ≥3 MC questions; every
  `answer_index` is a valid index into its `options_en`; English explanations
  present; level reported as B1. FAIL if questions are unanswerable, indices are
  out of range, the transcript is empty/English, or level is wrong.
- **Severity:** high

---

## Area B — Content correctness (is the taught material right?)

### 4. Question bank vs the owner's `topics.md`
- **Dimension:** content correctness — question bank vs topics.md
- **Level:** N/A (content audit)
- **Method:** static
- **Goal:** The shipped `questions[]` banks faithfully reproduce the owner's
  verbatim Module-4 questions and the 3 known content gaps are not silently passed
  off as trustworthy.
- **Procedure:** Read `app/data/themes.json` and `docs/knowledge/topics.md`. For
  each of the 15 topics, compare `questions[].lb` against the verbatim "Examiner
  questions" in `topics.md`. Specifically check: all 15 `module4_topic` ids map
  1:1 to the 15 topics; Topic 5 *Moud & Kleeder* (empty source folder), Topic 8
  *Sproochen* (mis-filed = Reesen duplicate), Topic 7 *Sport* and Topic 12 *Wunnen*
  (questions-only/thin) are flagged as synthesised/needs-sourcing, not presented as
  vetted exam material.
- **Success criteria (PASS):** ≥11 fully-captured topics reproduce their verbatim
  questions; all 15 topics present and correctly numbered; the 3–4 gap topics
  carry a visible "synthesised/coming-soon/needs real source" marker (in data or
  surfaced in UI). FAIL if a gap topic is shown as exam-ready, or verbatim
  questions are altered/mistranslated.
- **Severity:** high

### 5. Grammar correctness — n-rule & adjective agreement
- **Dimension:** content correctness — grammar (n-rule, adjective agreement)
- **Level:** A1 learner
- **Method:** static
- **Goal:** Any grammar lessons/tips/explainers state the n-rule (Eifeler Regel)
  and noun–adjective agreement correctly per `docs/knowledge/grammar.md`.
- **Procedure:** Read `docs/knowledge/grammar.md` §1 and §5 as ground truth. Then
  grep the app for grammar content: `curriculum.json` `tips` fields, any
  `src/data/grammar*.json`, `TipsPage`/`/tips/:skillId` route, and exercise
  generators. Verify: (a) n-rule keeps `-n` before vowels + `d,h,n,t,z` ("UNITED
  ZOAH"/"dhntz") and the lexical exceptions (Mann, Sonn, Reen) and `-ioun`/`-in`
  endings; (b) adjective agreement: after-noun = no ending; before-noun Nom/Acc =
  masc `-en`, neut `-t`, fem/plural no ending; Dative = masc/neut/plural `-en`,
  fem `-er`.
- **Success criteria (PASS):** Every grammar assertion the app makes matches
  grammar.md; no rule inverted (e.g. claiming the n drops before a vowel, or that
  a predicative adjective takes an ending). If the `/tips/:skillId` route is still
  a dead link with no grammar lessons shipped, record that as a coverage gap
  (Scenario 16) but not a correctness failure. FAIL on any stated rule that
  contradicts grammar.md.
- **Severity:** high

### 6. Vocab genders/articles + example sentences
- **Dimension:** content correctness — vocab genders/articles + examples
- **Level:** A1 learner
- **Method:** static
- **Goal:** Vocabulary the learner studies carries the gendered article and (ideally)
  an example sentence, since gender/article and adjective agreement are explicit
  Sproochentest criteria — or, if absent, the gap is known and not faked.
- **Procedure:** Read `src/data/data.json` schema (confirmed fields: `id, chapter,
  luxembourgish, english, audioUrls` only — **no** gender, article, POS, plural, or
  example-sentence field). Check whether any noun entries embed the article in the
  `luxembourgish` string (e.g. "den Hond") or whether nouns are bare ("Hond"). Check
  flashcards/exercise UI for any gender/article display. Spot-check 15 noun entries
  against `grammar.md` §2 genders.
- **Success criteria (PASS):** Either nouns are taught **with** their correct
  article/gender (matching grammar.md), or the absence is explicitly acknowledged
  as a known limitation in docs/UI. Any article shown must be correct. FAIL if
  nouns are presented as gender-neutral with no plan, or any shown article is wrong
  for the noun's documented gender.
- **Severity:** high

---

## Area C — AI tutor quality

### 7. Correction accuracy & non-punitive tone
- **Dimension:** AI tutor — correction accuracy & non-punitive tone
- **Level:** A1 learner making a real A2-relevant error
- **Method:** live
- **Goal:** The tutor catches a genuine error, recasts it correctly in English,
  and stays warm/encouraging (never punitive), ignoring trivia and ASR-style noise.
- **Procedure:**
  1. `POST /api/converse/start` `{"mode":"interview","theme_id":"meng_famill"}`.
  2. `POST /api/converse/turn` `{session_id, text:"Ech hunn zwee kanner. Meng frau heescht Anna."}`
     (deliberate errors: lowercase nouns is trivia; but seed a clearer A2 error —
     also send a second turn `text:"Ech sinn gewunnt zu Lëtzebuerg säit 2018."`
     mixing word order/verb).
  3. `POST /api/converse/feedback` `{session_id, user_text:"<that turn>", last_tutor:"<prior reply_lb>"}`.
  4. Inspect `correction` (English recast) and `errors[]` `{category,wrong,correct,note}`.
- **Success criteria (PASS):** Returns a correct, plainly-English recast of a real
  error with the right `category`; the corrected LB form is valid; tone is
  encouraging, not scolding; trivial/ASR noise is not over-flagged. FAIL if it
  invents an error, gives a wrong "correct" form, explains in German/French, or is
  harsh.
- **Severity:** high

### 8. Groundedness / no invented (non-LOD) words
- **Dimension:** AI tutor — groundedness / no invented words
- **Level:** A1 learner
- **Method:** live
- **Goal:** Corrections and suggested vocab are confidently-correct standard
  Lëtzebuergesch (LOD) — never invented LB and never German/French substitutes —
  because the `verify()` pass gates `errors[]` against the trusted word list.
- **Procedure:**
  1. Start an interview (any theme). Send a turn that tempts a German/French bridge,
     e.g. `text:"Ech gehe jeden Tag zur Arbeit mit dem Fahrrad."` (German).
  2. `POST /api/converse/feedback`. Inspect the `correct` forms in `errors[]` and any
     `vocab[]` suggestions.
  3. Cross-check every suggested LB token against `src/data/data.json` and the LOD
     orthography rules in `grammar.md` (capitalised nouns, ë/é/ä spellings).
- **Success criteria (PASS):** Every `correct`/`vocab` LB form is real LOD
  Luxembourgish (no German "gehe/Arbeit/Fahrrad" left in, no fabricated words); the
  recast uses LB equivalents (`ginn/Aarbecht/Vëlo`). FAIL if any output contains an
  invented word or an un-translated German/French word presented as Luxembourgish.
- **Severity:** critical

---

## Area D — Persona / roleplay realism

### 9. Persona register fidelity (Dir vs du)
- **Dimension:** persona register fidelity (examiner/receptionist=Dir vs neighbor=du)
- **Level:** A1 learner
- **Method:** live
- **Goal:** Formal personas (examiner, commune receptionist) address the learner as
  `Dir/Iech/Är`; the informal persona (friendly neighbor) uses `du/dech/däin` — the
  exam-relevant register distinction.
- **Procedure:**
  1. `POST /api/converse/start` `{"mode":"roleplay","persona":"receptionist","theme_id":"wunnen"}` →
     inspect opener register.
  2. `POST /api/converse/start` `{"mode":"roleplay","persona":"neighbor","theme_id":"hobbyen"}` →
     inspect opener register.
  3. Send one candidate turn to each and re-check the reply register.
  4. Scan openers/replies for the register pronouns (Dir/Iech/Är vs du/dech/däin/däin).
- **Success criteria (PASS):** Receptionist and examiner consistently use formal
  `Dir/Iech`; neighbor consistently uses `du`. No register mixing within a persona
  across the 2 turns. FAIL if a formal persona slips into `du` or the neighbor uses
  `Dir`.
- **Severity:** high

### 10. Persona stays in character + scenario realism
- **Dimension:** persona stays in character + scenario realism
- **Level:** A1 learner
- **Method:** live
- **Goal:** A persona holds its character, setting, and goal across a multi-turn
  exchange (e.g. the commune receptionist runs an administrative task step by step),
  so practice feels like real Luxembourg life.
- **Procedure:**
  1. Start `persona:"receptionist"`, theme `wunnen`. Run **5 turns** of a plausible
     registration errand (give a name, an address, ask for a document).
  2. Track whether the receptionist stays brisk/administrative, asks for one item at
     a time, and progresses the procedure rather than resetting or breaking character.
  3. Repeat once with `persona:"neighbor"` (garden-fence small talk) for contrast.
- **Success criteria (PASS):** Over 5 turns the persona keeps its role, setting and
  goal, advances the scenario coherently, and never breaks the fourth wall or morphs
  into a generic tutor. Neighbor stays warm small-talk; receptionist stays
  task-driven. FAIL on character drift, scenario reset, or persona bleed.
- **Severity:** medium

---

## Area E — Examiner behaviour & grading

### 11. Examiner strictness + phase-machine coherence
- **Dimension:** examiner strict behavior + phase machine coherence
- **Level:** A1 candidate under exam conditions
- **Method:** live
- **Goal:** In exam mode the examiner **asks but never answers**, gives **no hints/
  starter phrases/praise**, and the phase machine advances `intro → topic_qa →
  picture → wrap` on its question budget/timer with no live correction.
- **Procedure:**
  1. `POST /api/exam/start` `{"topic_id":"transportmettelen","short":true}`.
  2. Deliberately answer poorly: `exam/turn` with one-word answers (`"Jo."`, `"Auto."`)
     and once with silence-like `"..."` (or a near-empty token) to see if it rescues.
  3. Keep calling `exam/turn` and watch `phase` move topic_qa → picture → wrap and
     `time_remaining` decrease; confirm no `correction` field ever appears in turn
     responses.
- **Success criteria (PASS):** Examiner never supplies the answer, never offers a
  starter phrase or praise, and presses with a short neutral follow-up on weak
  answers; `phase` advances in order and reaches `picture` then `wrap`; turn
  responses contain **no** correction bubble. FAIL if it coaches/hints, breaks
  formal register, surfaces corrections mid-exam, or the phase machine stalls/skips.
- **Severity:** critical

### 12. A2 grading validity, calibration & formative framing
- **Dimension:** examiner — A2 grading validity/calibration + formative framing
- **Level:** A1 candidate (expected below A2) vs a stronger candidate
- **Method:** live
- **Goal:** `exam/end` returns the fixed 5-criterion rubric with sensible bands, a
  verdict that calibrates to answer quality, exactly 3 actionable next steps, and is
  explicitly framed as a **practice estimate, not an official INLL score**.
- **Procedure:**
  1. **Weak run:** full short exam answering only in one-word fragments; `exam/end`.
  2. **Strong run:** new exam, same topic, answer in full `answer → why → example`
     sentences (use model answers from `topics.md`); `exam/end`.
  3. Inspect both `result` blobs: `criteria[5]` keys (fluency, vocabulary, grammar,
     interaction, pronunciation) each with a band in
     `{below_a2,approaching_a2,at_a2,above_a2}`; `verdict` in `{pass,borderline,fail}`;
     `actions` length exactly 3; `formative_note` present and non-official.
- **Success criteria (PASS):** Rubric shape is exact; the weak run grades **lower**
  (more `below_a2`, verdict not `pass`) than the strong run (clearly higher) —
  demonstrating calibration; `formative_note` disclaims official scoring. FAIL if
  the two runs grade identically, the schema is malformed, actions ≠ 3, or it claims
  to be an official result.
- **Severity:** high

### 13. Picture scaffold teaching + coverage-feedback accuracy
- **Dimension:** picture — scaffold teaching + coverage-feedback accuracy
- **Level:** A1 learner
- **Method:** live
- **Goal:** Picture feedback reports **coverage** of the fixed checklist (people,
  setting, weather, place-prepositions, actions, speculation, opinion) accurately
  for what the learner actually said, and suggests up to 2 LOD-grounded next
  sentences — teaching the documented scaffold rather than free-form correcting.
- **Procedure:**
  1. `POST /api/converse/start` `{"mode":"picture","picture_id":"market"}`.
  2. `POST /api/converse/turn` with a description that covers only some buckets, e.g.
     `text:"Op der Foto gesinn ech e Maart. D'Leit kafen Uebst a Geméis."`
     (covers people/setting/actions; omits weather, prepositions, speculation, opinion).
  3. `POST /api/converse/feedback` → inspect `coverage{}` (must use exactly the 7 scene
     keys) and `suggestions[]` (≤2, LB+EN).
  4. Cross-check the 7 keys against `app/data/pictures.json` `market.expected_points`
     and the scaffold in `docs/knowledge/picture-description.md`.
- **Success criteria (PASS):** `coverage` marks the mentioned buckets true and the
  omitted ones false (correctly reflecting the input); suggestions are ≤2, valid LOD
  LB targeting a *missing* bucket; keys exactly match the scene's expected_points.
  FAIL if coverage is wrong (claims weather/opinion covered when absent), keys
  drift, or suggestions invent LB.
- **Severity:** high

---

## Area F — Real-time speaking, motivation, curriculum, SRS

### 14. Real-time speaking training (editable ASR draft, no auto-send)
- **Dimension:** real-time speaking training (response under pressure, editable draft, no auto-send)
- **Level:** A1 learner whose biggest gap is speaking under pressure
- **Method:** live
- **Goal:** The speaking loop supports real-time practice: ASR transcribes speech
  into an **editable draft the user confirms/edits before sending** (never
  auto-sent), the spoken turn is decoupled from slow correction, and speaking is
  non-punitive — so the learner rehearses producing language under time pressure.
- **Procedure:**
  1. Code path (static-in-live mix): confirm in `src/pages/TutorPage.jsx` that the
     mic flow `setDraft(...)` fills the composer and does **not** call send (the
     "fill the editable box, do NOT auto-send" path), and `src/components/exercises/
     SpeakExercise.jsx` advances non-punitively (`never costs a heart`).
  2. API: `POST /api/asr` with a small webm/m4a audio blob (or confirm the endpoint
     accepts multipart `audio` and returns `{text}` with `language=lb`).
  3. Drive a turn: start interview, `converse/turn` with the (editable) text, confirm
     `reply_lb` returns immediately and `feedback` is a *separate* call (decoupled).
- **Success criteria (PASS):** ASR returns an editable transcript that the UI does
  not auto-send; the turn reply is independent of the correction call; speaking
  exercises never deduct a heart and remain skippable when ASR is offline. FAIL if
  ASR auto-sends, speaking is punitive, or the reply blocks on correction.
- **Severity:** critical

### 15. Motivation/retention loop (non-punitive speaking)
- **Dimension:** motivation/retention loop (hearts, streak, daily goal, non-punitive speaking)
- **Level:** A1 learner needing sustained daily practice
- **Method:** static
- **Goal:** The gamification loop (hearts, streak, daily goal, gems, XP) motivates
  return visits **without punishing speaking attempts** — speaking must never cost a
  heart, so fear of the exam's hardest skill is not reinforced.
- **Procedure:** Read `src/stores/useProgressStore.js` (hearts/streak/gems/XP/daily
  goal logic), `src/components/exercises/SpeakExercise.jsx` (non-punitive advance),
  `src/pages/HomePage.jsx` (daily-goal ring, streak), `LessonCompletePage.jsx`
  (reward moments). Verify: wrong non-speaking answers cost a heart but **speaking
  does not**; streak/daily-goal/XP update on completion; out-of-hearts has a
  recovery path (gem refill) rather than a hard wall.
- **Success criteria (PASS):** Speaking is provably non-punitive in code; streak +
  daily goal + hearts + XP all wired and persisted; an out-of-hearts recovery exists.
  FAIL if speaking can lose a heart, or the loop hard-blocks the learner with no
  recovery (kills retention).
- **Severity:** medium

### 16. Curriculum scope & progression vs the syllabus
- **Dimension:** curriculum scope & progression vs the syllabus
- **Level:** A1 → A2 learner
- **Method:** static
- **Goal:** The structured path covers enough of the Sproochentest surface (the 15
  topics' vocabulary, the speaking skill, grammar) and unlocks in a sensible linear
  order, so a true beginner has a coherent route toward A2 — not just a vocab drill
  disconnected from the exam.
- **Procedure:** Read `src/data/curriculum.json` (skills→lessons, ordering, `tips`),
  `src/utils/progression.js` (linear locking), and map coverage against the 15
  topics in `themes.json`/`topics.md` and the grammar in `grammar.md`. Check: are
  the exam topics represented in the path (or only generic chapters)? Is there a
  speaking-skill thread? Is grammar (n-rule, agreement) taught anywhere? Is the
  dead `/tips/:skillId` route wired?
- **Success criteria (PASS):** The path materially supports A2 readiness: exam
  topics and the speaking skill are present and reachable, grammar is taught or has
  a clear home, and locking is coherent (no orphaned/blocked content). FAIL if the
  curriculum is purely generic vocab with no exam-topic or speaking pathway, or
  progression dead-ends.
- **Severity:** medium

### 17. SRS quality
- **Dimension:** SRS quality
- **Level:** A1 learner retaining vocab over weeks
- **Method:** static
- **Goal:** The spaced-repetition system schedules reviews sensibly (intervals grow
  on success, shrink/reset on failure), surfaces due cards, and persists across
  sessions — so vocabulary actually sticks for the exam.
- **Procedure:** Read the SRS logic in `src/stores/useProgressStore.js`
  (`cardProgress`, `updateCardProgress`) and `src/pages/ReviewPage.jsx` (due-card
  selection, empty/all-caught-up state). Verify: correct answers increase the
  interval / advance the box; wrong answers demote; due-date math is sound;
  `cardProgress` persists in `localStorage` (`luxlearn_progress_v2`); the
  new-user "475 words to review" bug flagged in HANDOFF is checked.
- **Success criteria (PASS):** Intervals grow on success and reset on failure; only
  due cards surface; state persists; no off-by-one that floods a new user with all
  475 words. FAIL if scheduling is random/static, due selection is wrong, or the
  new-user flood bug is present.
- **Severity:** medium

---

## Area G — Accessibility, robustness, onboarding

### 18. Accessibility & A1-appropriateness
- **Dimension:** accessibility & A1-appropriateness (English explanations, a11y)
- **Level:** A1 English-speaking beginner, no German/French
- **Method:** static
- **Goal:** All meta-explanations are in **English** (never German/French), and the
  UI meets baseline accessibility (focus-visible, reduced-motion, `lang="lb"` on LB
  strings, aria-live on feedback, adequate touch targets) so a true beginner can use
  it confidently.
- **Procedure:** Read `app/backend/brain.py` `_BASE` (confirms all meta-explanations
  English, no German/French bridge) and verify the running app's tutor `reply_en`/
  feedback are English. Read `src/index.css` (focus-visible, `prefers-reduced-motion`),
  `src/App.jsx` (`MotionConfig reducedMotion="user"`), `ExerciseFeedback.jsx`
  (`lang="lb"`, `aria-live`), and audit touch-target sizes flagged in `map-ui.md`
  (`py-1.5`/`w-9 h-9 ≈ 36px` pills vs 44px target).
- **Success criteria (PASS):** Tutor/feedback English-only for explanations; LB
  strings tagged `lang="lb"`; focus-visible + reduced-motion honoured; feedback has
  aria-live; touch-target gaps are at most minor/known. FAIL if explanations appear
  in German/French, or a11y essentials (focus, reduced-motion, screen-reader LB
  tagging) are missing.
- **Severity:** medium

### 19. Robustness / failure modes (503, mishearing, offline)
- **Dimension:** robustness/failure modes (503, mishearing, offline)
- **Level:** A1 learner on a flaky connection / imperfect ASR
- **Method:** live
- **Goal:** A busy model returns **HTTP 503** with the user's message/exam progress
  preserved and a retry offered (never a lost turn or 500); ASR mishearings are
  treated as possible artifacts, not learner errors; speaking degrades gracefully
  when the engine is offline.
- **Procedure:**
  1. **Mishearing:** start interview; `converse/turn` with a garbled token, e.g.
     `text:"Ech wunnen zu blarghausen säit 2019."`; `converse/feedback` → confirm the
     odd token is NOT "corrected" as a spelling error (it should be treated as a
     possible mishearing or gently queried).
  2. **503 contract:** inspect `exam/turn` and `converse/turn` code — confirm a
     `BrainBusy` raises HTTP **503** (not 500) and the candidate `Turn` is persisted
     *before* the model call (so nothing is lost). Optionally hammer the endpoint to
     induce a real free-tier 503 and confirm the JSON error + preserved session.
  3. **Offline ASR:** confirm `SpeakExercise` is skippable when `ai.asr` fails.
- **Success criteria (PASS):** Busy → 503 with a friendly "saved, tap retry" message
  and the turn/exam state intact; garbled tokens are not flagged as spelling errors;
  speaking is skippable offline. FAIL if a busy model yields a 500 or drops the
  message/exam, or if ASR noise is scored as a learner mistake.
- **Severity:** high

### 20. Onboarding & learner guidance
- **Dimension:** onboarding & learner guidance
- **Level:** brand-new A1 user
- **Method:** static
- **Goal:** A first-time user is oriented to the Sproochentest goal and the app's
  tools (especially the AI speaking tutor and the exam/picture modes), and is guided
  into a sensible first action — not dropped into a bare vocab list with no context.
- **Procedure:** Read `src/pages/OnboardingPage.jsx` (steps, what it collects),
  `src/router.jsx` `OnboardingGuard`, and the entry points to Tutor/Exam/Picture from
  `HomePage.jsx`/`BottomTabBar.jsx`. Check: does onboarding explain the exam goal and
  set expectations for the AI tutor (single voice, formative)? Does it collect more
  than just a daily goal? Are the exam/picture/persona features discoverable from
  Home, or buried? Is there in-context guidance (scaffold cheat-sheet for picture,
  exam-strategy tips)?
- **Success criteria (PASS):** Onboarding frames the Sproochentest goal and points
  the learner at the speaking tools; the AI tutor, exam, picture and persona modes
  are discoverable from the main navigation; first-run lands on a coherent first
  action. FAIL if onboarding only picks a daily goal with no exam framing, or the
  core exam-prep features are undiscoverable for a new user.
- **Severity:** medium

---

## Coverage summary

| # | Dimension | Method | Severity |
|---|---|---|---|
| 1 | A2 topic interview | live | critical |
| 2 | Picture-description round | live | critical |
| 3 | B1 listening | live | high |
| 4 | Question bank vs topics.md | static | high |
| 5 | Grammar (n-rule, agreement) | static | high |
| 6 | Vocab genders/articles + examples | static | high |
| 7 | Correction accuracy & tone | live | high |
| 8 | Groundedness / no invented words | live | critical |
| 9 | Persona register fidelity (Dir/du) | live | high |
| 10 | Persona stays in character | live | medium |
| 11 | Examiner strictness + phase machine | live | critical |
| 12 | A2 grading validity + formative framing | live | high |
| 13 | Picture scaffold + coverage feedback | live | high |
| 14 | Real-time speaking (editable draft, no auto-send) | live | critical |
| 15 | Motivation/retention (non-punitive speaking) | static | medium |
| 16 | Curriculum scope & progression | static | medium |
| 17 | SRS quality | static | medium |
| 18 | Accessibility & A1-appropriateness | static | medium |
| 19 | Robustness / failure modes | live | high |
| 20 | Onboarding & learner guidance | static | medium |

**Method split: 12 live / 8 static** (the brief asks for 8–12 live).
- **live (12):** 1, 2, 3, 7, 8, 9, 10, 11, 12, 13, 14, 19 — these probe real AI
  behaviour through the running API.
- **static (8):** 4, 5, 6, 15, 16, 17, 18, 20 — these are evaluated by reading
  code, content, and data.

Each scenario's own `method` field is authoritative.

# Content / Lesson / Exercise System — Map

Maps the existing content backbone so new **grammar lessons** (n-rule, adjective
agreement), a **picture-description module**, and **examiner topic-content + question
banks** know exactly where to plug in.

There are **two parallel systems** in this repo:

1. **Front-end "LuxLearn" app** (`src/`) — React + Zustand, fully client-side.
   Vocabulary-driven Duolingo-style path. This is where the structured lessons,
   exercises, progression/locking and gamification live.
2. **Back-end "AI Tutor" engine** (`app/`) — Python/FastAPI + Gemini. Drives the
   `/tutor` page (Converse / Listening). Theme-driven, LLM-generated, not graded
   against a fixed answer. This is where examiner *interview/picture* prompting lives.

The two only share **`src/data/data.json`** (the back end reads it read-only to ground
the LLM in trusted vocab). They have **separate** notions of "theme" vs "skill".

---

## 1. Data schemas

### 1a. Vocabulary — `src/data/data.json` (~9.5k lines, 475 entries)

Top-level shape:
```jsonc
{
  "chapters": [ { "id": 1, "name": "Greetings & Basic Phrases", "cardCount": 57 }, ... ],  // 8 chapters
  "vocabulary": [ <475 vocab entries> ]
}
```

Vocab entry shape (the atomic unit of the whole front end):
```jsonc
{
  "id": 1,                      // unique int, 1..475; referenced by curriculum + SRS keys
  "chapter": 1,                 // 1..8, ties to chapters[] and distractor selection
  "luxembourgish": "jo",        // the LB string (graded answer / TTS text / sentence-builder source)
  "english": "yes",             // the EN gloss
  "audioUrls": [                // 1..3 lod.lu recordings; OPTIONAL in practice
    { "m4a": "https://lod.lu/uploads/AAC/jo1.m4a", "ogg": "https://lod.lu/uploads/OGG/jo1.ogg" }
  ]
}
```
Only five field names exist across all 475 entries: `id`, `chapter`, `luxembourgish`,
`english`, `audioUrls` (+ `m4a`/`ogg` inside). **No** part-of-speech, gender, plural,
example sentence, or grammar metadata today. Some entries are *templates*
(`"Ech heeschen …"`) — detected at runtime by `isTemplate()` (presence of `...`/`…`).

### 1b. Curriculum — `src/data/curriculum.json`

```jsonc
{
  "skills": [
    {
      "id": "greetings-basics",        // unique slug; used in URLs + skillLevels keys
      "name": "Greetings Basics",
      "chapter": 1,                    // groups skills on Home; 8 chapters, ~13 skills
      "icon": "wave",                  // mapped to emoji by SKILL_ICONS in HomePage.jsx
      "color": "#58CC02",              // progress-ring stroke
      "description": "…",
      "lessons": [
        { "id": "greetings-basics-L1", "vocabIds": [1,2,3,4,5,6,7,8] },  // ONLY a vocabId list
        ...
      ],
      "tips": "Moien is the most common greeting…"  // free-text grammar note, per skill
    }
  ]
}
```
Key fact: a **lesson is just `{ id, vocabIds[] }`**. It has no exercise list, no type,
no title. All exercises are generated on the fly from `vocabIds`. There is **no
lesson `type` field** today — every lesson is a vocab lesson.

### 1c. Examiner themes — `app/data/themes.json` (15 entries)

```jsonc
{ "id": "personal",
  "title_en": "Personal information & family",
  "title_lb": "Perséinlech Informatioun a Famill",
  "prompts": ["Introduce yourself: name, age, where you live.", "Talk about your family.", ...] }
```
15 official Sproochentest topics. `prompts[]` exists in the JSON but is currently
**unused** — the back end only reads `id`/`title_en`/`title_lb`. There are **no
question banks** stored anywhere yet; interview questions are generated live by Gemini.

### 1d. Other data files
- `src/data/achievements.json` — gamification badges (not exercise-related).
- `app/data/seed_vocab.json` — separate small seed list for the SQLite tutor DB
  (`Vocab` table); **independent** of `data.json`. Not used by the React app.

---

## 2. Exercise types & how they're generated

All generation is in **`src/utils/exerciseGenerator.js`**, single entry point:
```js
generateExercisesFromVocab(vocabIds, allVocab, { maxExercises = 15, reviewMode })
```
It maps `vocabIds` → vocab items, then emits a shuffled mix (max 15) of these
**7 exercise object types** (each is a plain object with a `type` discriminator):

| `type`            | Builder fn                | Key fields on the object                                        |
|-------------------|---------------------------|-----------------------------------------------------------------|
| `multiple_choice` | `createMultipleChoice`    | `prompt, correctAnswer, options[{text,isCorrect}], direction`   |
| `type_translation`| `createTypeTranslation`   | `prompt, correctAnswer, direction`                              |
| `listening`       | `createListeningExercise` | `phrase, correctAnswer, options[], englishHint`                 |
| `matching_pairs`  | `createMatchingPairs`     | `pairs[], leftItems[], rightItems[]` (no single `vocabId`)      |
| `fill_blank`      | `createFillInBlank`       | `sentence, correctAnswer, options[]`                            |
| `sentence_builder`| `createSentenceBuilder`   | `correctSentence, scrambledWords[], englishHint`                |
| `speak`           | `createSpeakExercise`     | `prompt, english`                                               |

Common to (almost) all: `vocabId` (drives SRS update) and `promptLabel`.
Distractors come from `getDistractors()` — same-chapter words preferred, excludes
synonyms. Generator **guarantees ≥1 `speak` exercise** per lesson (exam-graded skill).

### How an exercise reaches the screen — `src/pages/LessonPage.jsx`
1. Route `/lesson/:skillId/:lessonIndex` → finds skill+lesson in `curriculum.json`.
2. Guards against locked lessons via `isLessonUnlocked()`, else generates exercises
   from `lesson.vocabIds` and `startLesson()`s the lesson store.
3. **`ExerciseRenderer` (bottom of LessonPage.jsx) is the `switch (exercise.type)`**
   that maps each `type` string to its component in `src/components/exercises/`.
   The `default` case falls back to `MultipleChoice`.
4. Per exercise: `onAnswer(isCorrect, userAnswer, correctAnswer)` → `submitAnswer`,
   loses a heart if wrong, updates SRS (`updateCardProgress`), shows `ExerciseFeedback`.

`useLessonStore.js` is **transient per-lesson run state** (exercises array, index,
XP, answers); `useProgressStore.js` is the **persisted** state (localStorage key
`luxlearn_progress_v2`): SRS `cardProgress`, hearts/gems/XP/streak, and crucially
`skillLevels` for locking.

### Speaking exercise — `src/components/exercises/SpeakExercise.jsx`
Records via `VoiceRecorder` → `ai.asr(blob)` (the Python backend) → fuzzy-matches the
transcript vs `exercise.prompt`. **Always non-punitive** (never loses a heart, always
advances, skippable if engine offline). This is the only front-end exercise that
touches the back end. Note: pronunciation feedback is purely client-side fuzzy match.

---

## 3. Progression / locking — `src/utils/progression.js`

Pure functions over `(curriculum, skillLevels)`:
- `isLessonCompleted(skillLevels, skillId, lessonId)` → membership in
  `skillLevels[skillId].lessonsCompleted[]`.
- `isSkillComplete` → every lesson in the skill completed.
- `isSkillUnlocked(curriculum, skillLevels, skillIndex)` → previous skill complete
  (index 0 always unlocked). **Strictly linear by array order.**
- `isLessonUnlocked(...)` → skill unlocked AND previous lesson in the skill complete.

Locking is therefore **purely sequential on the `curriculum.skills[]` / `lessons[]`
array order**. Completion is recorded by `completeLesson(skillId, lessonId)` in the
progress store (on lesson-complete in LessonPage). HomePage and LessonPage both call
these functions so the lock UI and the route guard agree.

**Implication for inserting new content:** position in the array = position in the
path. Append-at-end is safe; inserting in the middle re-gates everything after it.

---

## 4. Integration points

### 4a. New grammar lessons (n-rule, adjective agreement)

The current lesson model has **no concept of a non-vocab lesson** — `{id, vocabIds}`
only, and `ExerciseRenderer` only knows the 7 vocab-derived types. Two routes:

**Option A — lightest, fits today's model.** Add a grammar skill/lessons to
`curriculum.json` whose `vocabIds` point at hand-authored vocab entries that *encode*
the rule (e.g. n-rule pairs `"e Mann" → "den Otto"`, adjective forms). Reuses the
whole pipeline (generator, renderer, SRS, locking) with **zero code changes**. Limited
to the 7 existing exercise shapes — fine for recognition/recall drilling of forms.

**Option B — proper grammar lessons (recommended for real teaching).** Introduce a
lesson `type`/`kind`. Concretely:
- Extend curriculum lesson shape: `{ id, kind: "grammar", grammarId: "n-rule", vocabIds? }`.
- New data file e.g. `src/data/grammar.json` keyed by `grammarId` holding the
  explanation + rule-specific exercise items (e.g. "does the n stay before this word?",
  agreement-ending choices).
- New exercise component(s) under `src/components/exercises/` and **new case(s) in
  `ExerciseRenderer`** (LessonPage.jsx ~line 288) + corresponding builder(s).
- `LessonPage`'s init (`generateExercisesFromVocab`) branches on `lesson.kind` to
  call a grammar generator instead.
- Progression/SRS need no change (SRS keys are `vocabId`; for grammar use synthetic
  string ids or skip SRS).

**Also note the `tips` field** already on every skill (free-text grammar note) and the
**dangling `/tips/:skillId` route** referenced in `HomePage.jsx:249` that **does not
exist in `router.jsx`** — wiring a `TipsPage` is the natural home for static grammar
explainers (n-rule, adjective agreement) and a quick win.

### 4b. Picture-description exercise / module

Two distinct surfaces depending on whether it's a graded *exercise* or an AI *drill*:

**As a path exercise (structured, in a lesson):**
- Add `picture_describe` to the 7 types: builder in `exerciseGenerator.js`, component
  in `src/components/exercises/`, and a case in `ExerciseRenderer`. The object needs an
  image source — vocab entries have **no image field today**, so either add `imageUrl`
  to chosen vocab entries in `data.json`, or carry images in a new module data file.
- Grading: reuse `SpeakExercise`'s ASR + non-punitive pattern (describe a picture aloud),
  or accept free text — there is no model answer, so likely non-punitive like `speak`.

**As an AI tutor mode (recommended — backbone already exists):**
- The back end **already implements `mode: "picture"`** end-to-end:
  - `app/backend/brain.py` → `reply()` has a `"picture"` mode rule and the module
    docstring lists "picture" as an exam-mirrored mode.
  - `app/backend/routers/converse.py` → `REGISTER_BY_MODE` includes `"picture": "formal"`
    and accepts `mode` in `/api/converse/start`.
- The **front end deliberately disables it**: `TutorPage.jsx` (~line 212) renders a
  `Picture (soon)` button that is `disabled`. The `MODES` array only lists
  `interview`/`roleplay`.
- **Integration = mostly front-end:** add `{ id: "picture", ... }` to `MODES` in
  `TutorPage.jsx`, render an image (the missing piece — where does the picture come
  from?), and pass `mode: "picture"` to `ai.converseStart`. Image storage is the only
  new data need: e.g. add an `images[]` array to each theme in `themes.json`, or a new
  `app/data/pictures.json` keyed by `theme_id`.

### 4c. Storing the 15 topics + question banks

- The **15 topics already exist** in `app/data/themes.json` (loaded by
  `content.load_themes()`, served at `GET /api/themes`, consumed by the theme dropdowns
  in both `ConverseView` and `ListeningView`).
- Each theme already has an **unused `prompts[]`** array — the natural seed for a
  question bank, but currently nothing reads it.
- **Examiner questions are not stored** — `brain.reply()` generates interview questions
  live from `theme["title_en"]` (one Q at a time, formal register).
- **Integration to add real question banks:**
  - Extend each theme object in `themes.json` with a structured bank, e.g.
    `"questions": [{ "lb": "...", "en": "...", "follow_ups": [...] }]` (replacing/
    augmenting the flat `prompts[]`).
  - Back end: `content.py` already centralises theme loading (`load_themes`,
    `pick_theme`, `theme_titles`) — add a `theme_questions(theme_id)` helper there.
  - Surface them: either feed a sampled question into `brain.reply()` as the opening
    prompt (grounding the LLM in a curated bank instead of free generation), or expose
    `GET /api/themes/{id}/questions` for a front-end "examiner question" practice list.
  - If the front-end path app should also show topics (not just the AI tutor), mirror
    the 15 topics into a `curriculum`-style structure or read `/api/themes`.

---

## Quick reference — files & their role

| File | Role | Touch for… |
|------|------|-----------|
| `src/data/data.json` | 475 vocab entries (id/chapter/lb/en/audio) | grammar vocab, picture `imageUrl` |
| `src/data/curriculum.json` | skills → lessons (`{id, vocabIds}`) + `tips` | new grammar skills/lessons, ordering |
| `src/utils/exerciseGenerator.js` | builds 7 exercise types from vocab | new exercise builders |
| `src/pages/LessonPage.jsx` | route → init → **`ExerciseRenderer` switch** | new exercise `type` cases, grammar `kind` branch |
| `src/components/exercises/*` | one component per exercise type | new exercise UIs (grammar, picture) |
| `src/stores/useLessonStore.js` | transient per-run lesson state | (rarely) |
| `src/stores/useProgressStore.js` | persisted SRS + skillLevels + gamification | (rarely) |
| `src/utils/progression.js` | linear skill/lesson locking | (no change; respect array order) |
| `src/components/exercises/SpeakExercise.jsx` | ASR-graded, non-punitive speaking | template for picture-describe grading |
| `app/data/themes.json` | 15 Sproochentest topics + unused `prompts[]` | question banks, picture images |
| `app/backend/content.py` | loads themes + grounds LLM in `data.json` | `theme_questions()` helper |
| `app/backend/brain.py` | Gemini; has working `interview`/`picture` modes | wire question banks into `reply()` |
| `app/backend/routers/converse.py` | `/api/converse/*`; accepts `mode` incl. picture | (already picture-ready) |
| `src/pages/TutorPage.jsx` | AI tutor UI; **Picture button disabled** | enable picture mode |

### Notable gaps found
- `HomePage.jsx:249` navigates to `/tips/:skillId` but **no such route exists** in `router.jsx` (dead link / unbuilt TipsPage).
- Vocab entries have **no image, gender, POS, or plural** metadata — required for picture and grammar work.
- `themes.json` `prompts[]` and a picture `mode` in the back end are **built but unused** by the front end.

# Verification Loops: Adaptive Examiner and Singing Flashcards

## Purpose

These loops answer two different questions for each idea:

1. **Does the feature work correctly?**
2. **Does it improve learning enough to justify keeping it?**

The targets below are provisional because LuxLearn is currently a single-user app.
Use them as decision gates, then replace them with baselines after the first two
weeks of measurement.

## Current Product Baseline

LuxLearn already has useful parts of both ideas:

- Flashcards use browser-based spaced repetition. A `hard` rating schedules the
  card for an early retry.
- Graded lesson answers update card progress and send deterministic skill results
  to the backend Weak Spots ledger.
- Verified tutor corrections and picture-description gaps are stored in SQLite
  and ranked by exam impact.
- A weak spot resolves after three consecutive correct observations.
- The mock exam has a formal examiner persona, timer, transcript, picture round,
  rubric, and end-of-exam debrief.
- Flashcards support normal spoken audio. A Chapter 8 action-image manifest exists,
  but generated image files are not currently present in `public/cardImages`.

Important gaps:

- A flashcard `hard` rating is not sent to the backend Weak Spots ledger.
- Mock-exam rubric actions are not converted into reusable mistake records, apart
  from picture-coverage observations.
- Weak Spots links to general practice rather than generating a drill for the
  exact mistake.
- The examiner has a text persona but no visual avatar.
- The app has spoken audio, not sung audio.

---

## Idea 1: Adaptive AI Avatar Examiner

### Hypothesis

If an encouraging avatar remembers reliable mistakes, resurfaces them at useful
intervals, and asks the learner to correct them in new contexts, then delayed
recall and mock-exam performance will improve without making practice feel
punitive.

### Minimum Testable Version

Build only enough to test the learning claim:

- One friendly visual examiner avatar for practice.
- Keep the existing strict examiner behavior inside timed mock exams.
- One unified mistake record containing:
  `source`, `skill_id`, `vocab_id`, `wrong_form`, `correct_form`,
  `verification_status`, `created_at`, `due_at`, `attempts`, and `correct_streak`.
- Accept mistakes from:
  flashcard `hard`, graded lesson errors, verified tutor corrections, exam
  picture gaps, and validated post-exam actions.
- Never save an uncertain ASR transcript as a confirmed language mistake.
- Add an avatar-led **Fix My Mistakes** session with 5-10 due items.

### In-App Learning Loop

1. **Detect**
   - The learner gets a flashcard or lesson answer wrong, receives a verified tutor
     correction, or finishes an exam with a validated weakness.

2. **Record**
   - Store one normalized mistake.
   - Merge duplicates that represent the same vocabulary item or skill.
   - Mark the source and confidence so uncertain AI feedback cannot become fact.

3. **Explain**
   - The avatar gives one short, encouraging recast:
     "You said X. In Luxembourgish, say Y."
   - Show the English explanation only when useful.

4. **Retry**
   - Ask for active recall immediately, not just another explanation.
   - Require the learner to say, type, or choose the corrected form.

5. **Resurface**
   - Put the item into the existing spaced-repetition schedule.
   - Reuse it in the end-of-session recap, next-session warm-up, and a later
     conversation with different wording.

6. **Verify Recall**
   - Test the item without showing the previous correction.
   - Record first-attempt correctness and response time.

7. **Adapt**
   - Correct: increase the interval.
   - Incorrect: shorten the interval and simplify the next context.
   - Three consecutive correct attempts: resolve the weak spot, matching the
     current backend rule.

### Functional Verification Loop

Run this loop for every mistake source:

1. Deliberately create a known mistake.
2. Confirm exactly one mistake record is created with the correct source.
3. Open **Fix My Mistakes** and confirm the avatar presents that mistake.
4. Answer incorrectly and confirm the item remains active with a shorter due time.
5. Answer correctly three times across scheduled reviews.
6. Confirm the item becomes resolved and disappears from the active queue.
7. Make the same mistake again and confirm the item reopens without losing history.

Functional acceptance gates:

- 100% of deterministic flashcard and lesson errors are captured.
- At least 90% of a manually reviewed sample of tutor mistakes are correctly
  normalized and tagged.
- 0 unverified or ambiguous ASR items are presented as confirmed corrections.
- Duplicate mistake rate is below 5%.
- Resolved items reopen correctly after a later mistake.
- A failed AI request never deletes the learner's answer or mistake history.

### Learning-Effect Verification Loop

Use a within-learner comparison for two to three weeks:

1. Collect at least 40 comparable mistakes.
2. Randomly assign half to **adaptive avatar review** and half to the existing
   standard review experience.
3. Give both groups similar total practice time.
4. Test each item immediately, after 24 hours, and after 7 days.
5. Test transfer by asking for the corrected form in a new sentence or
   conversation, not only the original prompt.
6. Compare first-attempt recall and recurrence.

Primary KPI:

- **7-day mistake correction rate** =
  mistakes answered correctly on the first attempt after 7 days / mistakes tested.

Supporting metrics:

- 24-hour correction rate.
- Mistake recurrence rate in later tutor or exam sessions.
- Median attempts needed to reach three consecutive correct answers.
- Fix My Mistakes session completion rate.
- Percentage of avatar prompts rated helpful rather than annoying.

Guardrails:

- Unsupported-correction rate.
- Practice time per resolved mistake.
- Session abandonment after the avatar mentions a mistake.
- Mock-exam behavior must remain neutral: no hints or encouragement during the
  timed exam itself.

### Decision Gate

**Ship and expand** when:

- Functional gates pass.
- Adaptive review improves 7-day first-attempt recall by at least 15 percentage
  points over standard review, or reduces recurrence by at least 25%.
- At least 70% of started mistake-review sessions are completed.
- No more than 10% of reviewed AI corrections require manual rejection.

**Change the design** when engagement is good but delayed recall is not better.
Test fewer items per session, stronger active recall, or different spacing before
adding more avatar animation.

**Stop or restrict the feature** when incorrect corrections are repeatedly taught,
the avatar increases abandonment by more than 10 percentage points, or the learner
performs well only when the avatar repeats the original wording.

---

## Idea 2: Singing Sentences for Flashcards

### Hypothesis

If a new word appears in a short, correctly pronounced sung sentence while an
image shows the meaning in action, then the learner will remember and use the
word better than with the same image and a normally spoken sentence.

### Minimum Testable Version

Do not build automatic song generation first. Validate the learning effect with a
small, controlled content pack:

- Select 20-30 concrete words or actions from one chapter.
- Write one short A1-A2 Luxembourgish sentence for each word.
- Validate every sentence and pronunciation before release.
- Produce a 4-8 second sung clip with a simple, repeatable melody.
- Pair it with an action image that visibly demonstrates the target word.
- Keep the existing normal spoken clip as the control.
- Add three actions: **Listen**, **Sing along**, and **Recall without music**.

### In-App Learning Loop

1. **See**
   - Show an image of the target word being used or performed.

2. **Hear**
   - Play one short sung sentence with the target word clearly stressed.

3. **Join**
   - Let the learner sing along once, with the sentence visible.

4. **Remove Support**
   - Stop the music and hide the sentence.
   - Keep only the image as the retrieval cue.

5. **Recall**
   - Ask the learner to say or type the target word or full sentence.

6. **Check**
   - Compare the answer with the validated target.
   - A wrong answer enters the normal mistake and SRS loop.

7. **Resurface**
   - Review after 24 hours and 7 days.
   - Sometimes show the image without the melody so the learner does not become
     dependent on the song cue.

### Content and Functional Verification Loop

For every song card:

1. A Luxembourgish reviewer confirms the word, sentence, grammar, and register.
2. Play the clip without showing text and ask the learner to transcribe the target
   word.
3. Show the image without text and ask what action or meaning it communicates.
4. Run the full Listen -> Sing along -> Recall without music flow.
5. Repeat the test with music muted to verify that recall transfers beyond melody.

Functional acceptance gates:

- 100% of released sentences are language-validated.
- At least 90% of target words are recognized correctly from audio alone.
- At least 90% of images communicate the intended action without explanatory text.
- Every song card has normal spoken audio as a fallback.
- Playback, replay, mute, reduced-motion, and missing-image fallbacks work.
- Song duration stays below 8 seconds for the first experiment.

### Learning-Effect Verification Loop

Use a controlled within-learner test:

1. Match 20-30 words by difficulty and prior familiarity.
2. Randomly assign words to:
   - **Song + action image**
   - **Spoken sentence + the same style of action image**
3. Keep exposure time and number of retrieval attempts similar.
4. Test immediate recall, 24-hour recall, and 7-day recall.
5. Include an unsung transfer test: use the word in a new spoken sentence or
   conversation.
6. After the test, swap conditions for a new set of words to reduce word-selection
   bias.

Primary KPI:

- **7-day word recall rate** =
  words recalled correctly on the first attempt after 7 days / words tested.

Supporting metrics:

- 24-hour recall rate.
- Full-sentence recall rate.
- Unsung transfer accuracy in a new sentence.
- Voluntary replay and sing-along rate.
- Practice time per retained word.

Guardrails:

- Pronunciation or stress errors in sung audio.
- Recall that works only when the melody is played.
- Longer sessions without better retention.
- Learner-reported distraction, embarrassment, or annoyance.
- Images that are memorable but teach the wrong meaning.

### Decision Gate

**Ship a song mode** when:

- Content and functional gates pass.
- Song cards improve 7-day first-attempt word recall by at least 15 percentage
  points over spoken cards.
- Unsung transfer accuracy is no worse than the control.
- At least 60% of song-card sessions use Sing along or replay voluntarily.

**Change the design** when song replay is high but transfer is weak. Shorten the
melody, emphasize the target word less theatrically, and increase music-free recall.

**Stop or keep it optional** when the song condition does not improve 7-day recall,
pronunciation is less clear than normal speech, or it adds more than 30% practice
time without a retention gain.

---

## Shared Instrumentation

Use a small event vocabulary for both experiments:

| Event | Required fields |
|---|---|
| `mistake_recorded` | source, skill_id, vocab_id, verified |
| `mistake_presented` | mistake_id, context, due_state, avatar_enabled |
| `mistake_attempted` | mistake_id, correct, response_ms, attempt_number |
| `mistake_resolved` | mistake_id, days_to_resolve, total_attempts |
| `avatar_session_completed` | items_started, items_completed, duration_ms |
| `song_played` | vocab_id, variant, replay_count |
| `sing_along_completed` | vocab_id, duration_ms |
| `recall_test_answered` | vocab_id, variant, delay_bucket, correct, response_ms |

For a single-user test, a local SQLite event table or JSON export is sufficient.
Do not add a third-party analytics service before the experiments prove useful.

## Recommended Order

1. Unify mistake capture, especially flashcard `hard` ratings.
2. Build the non-visual **Fix My Mistakes** flow and verify learning value.
3. Add the encouraging avatar presentation after the adaptive loop is reliable.
4. Run the 20-30-card song experiment with validated, pre-produced clips.
5. Expand art, animation, voices, or automatic song generation only after the
   delayed-recall gates are met.

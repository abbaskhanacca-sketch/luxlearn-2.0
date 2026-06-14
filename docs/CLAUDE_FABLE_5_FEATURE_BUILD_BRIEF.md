# LuxLearn Feature Brief: Adaptive Examiner and Singing Flashcards

## Product Goal

Make Luxembourgish practice more memorable and personally relevant by:

1. Turning learner mistakes into targeted, adaptive practice.
2. Using short songs and action images to strengthen vocabulary recall.

These features should improve the learner's ability to recall and use
Luxembourgish independently, especially during Sproochentest speaking practice.

---

# Feature 1: Adaptive AI Examiner Avatar

## Desired Outcome

The learner should feel that the examiner knows their learning history, recognizes
recurring difficulties, and helps them correct those difficulties without making
practice stressful.

The feature succeeds when the learner:

- Encounters previous mistakes again at useful intervals.
- Understands why an answer was wrong.
- Produces the corrected answer without being shown it.
- Uses the correction successfully in a different sentence or conversation.
- Makes the same mistake less frequently over time.
- Feels encouraged during practice while still experiencing realistic mock exams.

## Avatar Personality

The practice avatar should be:

- Friendly and encouraging.
- Calm when the learner makes a mistake.
- Playful enough to make repetition enjoyable.
- Concise rather than overly talkative.
- Respectful and suitable for an adult learner.

The avatar can use a small set of expressions:

- Greeting and ready to practise.
- Listening or thinking.
- Gentle correction.
- Encouragement after another attempt.
- Celebration after successful independent recall.

The visual avatar should initially be lightweight rather than a generated
talking-head video. A well-designed illustrated character with subtle animation is
enough to test whether the personality improves practice.

## Practice and Exam Personalities

The avatar must behave differently in the two contexts.

### Practice Mode

- Warm and encouraging.
- Gives short explanations and corrections.
- Allows another attempt.
- Offers a hint only when the learner remains stuck.
- Celebrates successful recall.

### Mock Exam Mode

- Formal, neutral, and realistic.
- Uses the formal Luxembourgish register.
- Gives no hints, corrections, praise, or encouragement during the timed exam.
- Shows feedback only after the exam.

This separation protects the realism of the Sproochentest simulation.

## Mistakes to Remember

The examiner should remember mistakes from:

- Flashcards marked `hard`.
- Incorrect lesson answers.
- Incorrect review answers.
- Verified AI tutor corrections.
- Missing elements in picture descriptions.
- Repeated weaknesses found in mock exams.

Each mistake should retain:

- What activity produced it.
- The relevant vocabulary item or language skill.
- What the learner answered.
- The correct answer or target behavior.
- Whether the correction was reliably verified.
- When the mistake occurred.
- How often it has happened.
- When it should be reviewed again.
- Previous review attempts.
- Consecutive correct attempts.
- Whether it is active, improving, or resolved.

Unclear speech-recognition results must not be treated as confirmed learner
mistakes.

## Mistake Learning Loop

### 1. Detect

The app identifies a reliable mistake from a flashcard, lesson, tutor conversation,
picture description, review session, or mock exam.

### 2. Record

The mistake is added to one learning history. Repeated instances of the same
mistake strengthen its priority instead of creating confusing duplicate entries.

### 3. Explain

The avatar gives a short correction:

> You said **X**. In Luxembourgish, say **Y**.

The explanation should focus on one important learning point rather than correcting
every minor issue at once.

### 4. Retry

The learner must actively produce the correction by:

- Speaking it.
- Typing it.
- Completing a sentence.
- Rebuilding a sentence.
- Selecting the correct form when an easier step is needed.

Simply viewing the correct answer does not count as successful recall.

### 5. Resurface

The mistake should return through:

- An immediate second attempt.
- The end-of-session recap.
- The next session's warm-up.
- A dedicated mistake-review session.
- A later conversation using different wording.
- Spaced review after longer delays.

### 6. Test Transfer

The learner should use the corrected word or pattern in a new context. This
confirms actual learning rather than memorization of the original question.

### 7. Resolve or Reopen

- Correct answers increase the review interval.
- Incorrect answers bring the item back sooner.
- Three consecutive correct reviews resolve the weak spot.
- A later recurrence reopens it while preserving its history.

## Fix My Mistakes

Add a dedicated **Fix My Mistakes** practice experience.

Each session should:

- Contain approximately 5-10 due mistakes.
- Prioritize recent, repeated, and exam-relevant weaknesses.
- Mix vocabulary and broader speaking skills.
- Explain why an item is being reviewed.
- Use active recall rather than passive correction cards.
- End with a clear recap.

The completion recap should show:

- Mistakes corrected independently.
- Mistakes that still need practice.
- Weak spots that are improving.
- Resolved weak spots.
- When the next review is due.

## Conversation Adaptation

The tutor should occasionally include due weak spots naturally in conversation.

Examples:

- A previously missed food word appears in a café role-play.
- Incorrect formal pronouns return during an examiner conversation.
- A missing picture-description skill returns with a different image.
- A weak answer structure is practised through “answer, reason, example.”

The tutor should not overload every conversation with mistakes. Most conversation
should remain natural, with one or two targeted recall opportunities.

## Session Recaps

Tutor and exam recaps should be more actionable than a general summary.

A recap should show:

- What the learner did well.
- One to three important mistakes.
- Corrected examples.
- Which mistakes were already recurring.
- What will return in future practice.
- A direct option to start **Fix My Mistakes**.

## Functional Verification Loop

For every supported mistake source:

1. Create a known mistake.
2. Confirm that one correctly classified mistake is recorded.
3. Confirm that it appears in **Fix My Mistakes** when due.
4. Answer incorrectly and confirm that it remains active.
5. Answer correctly across three scheduled reviews.
6. Confirm that it becomes resolved.
7. Make the mistake again and confirm that the same learning history reopens.

Required quality:

- All deterministic flashcard and lesson mistakes are captured.
- Verified tutor corrections are classified accurately.
- Unverified speech-recognition output is never taught as a correction.
- Duplicate mistake records are rare.
- Failed AI requests never remove answers or learning history.
- Mock exams never show live coaching.

## Learning Verification Loop

Compare adaptive mistake review with the current standard review experience.

1. Collect at least 40 comparable mistakes.
2. Assign half to adaptive review and half to standard review.
3. Keep practice time similar.
4. Test immediate recall.
5. Test first-attempt recall after 24 hours.
6. Test first-attempt recall after seven days.
7. Test each correction in new wording or a new conversation.

### Primary Measure

**Seven-day mistake correction rate**

The percentage of mistakes answered correctly on the first attempt after seven
days.

### Supporting Measures

- Mistake recurrence in later tutor sessions.
- Mistake recurrence in mock exams.
- Attempts required to resolve a weak spot.
- Mistake-review session completion.
- Time required per resolved mistake.
- Learner rating of avatar feedback.

### Success Threshold

Expand the feature when:

- Seven-day recall improves by at least 15 percentage points, or mistake recurrence
  decreases by at least 25%.
- At least 70% of started mistake-review sessions are completed.
- Incorrect AI corrections remain below 10% of reviewed corrections.

Revise the learning flow before adding more avatar animation if the feature is
engaging but does not improve delayed recall.

---

# Feature 2: Singing Sentences for Flashcards

## Desired Outcome

The learner should connect a new word with:

- Its meaning.
- A visible action or situation.
- Its sound and pronunciation.
- A short memorable sentence.
- Their own spoken production.

The learner should later recall and use the word without needing to hear the song.

## Card Experience

Each singing card should contain:

- One target Luxembourgish word or phrase.
- A picture showing the meaning in action.
- One short A1-A2 Luxembourgish sentence containing the target.
- A clear sung version lasting approximately 4-8 seconds.
- A normal spoken version.
- An English meaning.
- **Listen**, **Sing Along**, and **Recall Without Music** controls.

## Best Initial Vocabulary

Start with 20-30 words from one chapter.

Prioritize:

- Common action verbs.
- Concrete nouns.
- Everyday phrases.
- Words that are easy to demonstrate visually.
- Vocabulary useful for Sproochentest themes.

Avoid beginning with:

- Abstract grammar concepts.
- Long sentences.
- Words with difficult sung pronunciation.
- Sentences that require unverified grammar or vocabulary.

## Song Design

The first version should use a small number of simple, consistent melodies.

Each song should:

- Keep the target word clearly intelligible.
- Use natural Luxembourgish stress.
- Avoid stretching syllables until pronunciation becomes misleading.
- Remain short enough to replay without becoming annoying.
- Use minimal background music.
- Work well on a phone speaker.

The goal is memory support, not musical entertainment.

Automatic song generation should come later. The initial pilot should use a
small, carefully reviewed content pack so the learning effect can be measured
without unreliable language or pronunciation.

## Action Images

The image must communicate the target meaning without relying on written text.

Good examples:

- “To drink” shows a person drinking.
- “To run” shows a person running.
- “To buy” shows a shopper exchanging money for an item.
- “I am drinking water” shows a person actively drinking a glass of water.

The same visual style should be used across the pilot so image quality does not
distort the song comparison.

Images should:

- Make the target action visually central.
- Avoid unnecessary objects and visual clutter.
- Avoid text, logos, and watermarks.
- Be culturally neutral and suitable for adults.
- Include accessible alternative text.

## Singing Learning Loop

### 1. See

Show the action image and the English meaning.

### 2. Hear

Play the sung Luxembourgish sentence. Visually highlight the target word while it
is sung.

### 3. Sing Along

Replay the song while showing the sentence. Let the learner speak or sing with it.

### 4. Remove Support

Hide the sentence and stop the music. Keep only the action image.

### 5. Recall

Ask the learner to say or type:

- The target word for beginner cards.
- The full sentence for more advanced cards.

### 6. Correct

Give concise feedback and allow another attempt.

### 7. Schedule

Send incorrect answers into the same SRS and **Fix My Mistakes** systems used by
the rest of the app.

### 8. Transfer

Later test the word:

- Without the song.
- With a different image.
- Inside a new sentence.
- During an AI tutor conversation.

This prevents melody-dependent recall.

## Normal Audio Fallback

Every singing card must retain normal spoken audio.

The learner should be able to:

- Hear natural pronunciation.
- Compare sung and spoken forms.
- Disable music.
- Use the card when song playback is unavailable.
- Practise in quiet environments without singing.

## Content Verification Loop

For every pilot card:

1. Confirm that the word and sentence are correct Luxembourgish.
2. Confirm that grammar and register match the intended context.
3. Confirm that the sung pronunciation is understandable.
4. Play the song without text and identify the target word.
5. Show the image without text and identify its meaning.
6. Complete recall without music.
7. Confirm that an incorrect response enters normal review.

Required content quality:

- Every released sentence and clip is language-reviewed.
- At least 90% of pilot target words are recognizable from audio alone.
- At least 90% of images communicate the intended meaning without explanatory
  text.
- Every song card has a working normal-audio fallback.
- Missing images or song files do not break the flashcard session.

## Learning Verification Loop

Compare:

- **Song plus action image**
- **Spoken sentence plus an equivalent action image**

Use 20-30 words matched by difficulty and prior familiarity.

For both groups:

1. Keep exposure time similar.
2. Use the same number of active-recall attempts.
3. Test immediate recall.
4. Test recall after 24 hours.
5. Test recall after seven days.
6. Test the word in a new, unsung sentence.
7. Repeat with a second word set and swap the conditions.

### Primary Measure

**Seven-day word recall rate**

The percentage of words recalled correctly on the first attempt after seven days.

### Supporting Measures

- 24-hour recall.
- Full-sentence recall.
- Unsung transfer accuracy.
- Song replay frequency.
- Sing-along participation.
- Practice time per retained word.
- Learner enjoyment or annoyance.

### Success Threshold

Expand the feature when:

- Seven-day recall improves by at least 15 percentage points over spoken
  flashcards.
- Recall in unsung sentences is at least as good as the spoken control.
- At least 60% of song sessions include voluntary replay or Sing Along.

Keep singing optional or revise it when:

- Pronunciation is less clear than normal speech.
- Recall works only while the melody is playing.
- Practice time increases by more than 30% without better retention.
- The learner finds repeated songs distracting.

---

# Shared Product Requirements

## Local and Private

Learning history and experiment results should remain local, consistent with the
current app. A third-party analytics service is unnecessary for the pilot.

## Accessible

- All controls should meet comfortable mobile touch-target sizes.
- Song playback must have visible controls.
- Images need alternative text.
- Animation should respect reduced-motion settings.
- Color should not be the only indication of success or error.
- The core learning activity must remain usable without singing.

## Resilient

- Missing song or image assets should fall back gracefully.
- A failed AI response should retain the learner's input.
- Review history should survive app restarts.
- Existing flashcard, tutor, review, and mock-exam flows should continue working.

## Honest Feedback

- AI-generated corrections should be shown only when verified.
- Mock-exam scores should remain clearly described as practice estimates.
- The app should distinguish speech-recognition uncertainty from language errors.

---

# Recommended Product Approach

## 1. Prove the Learning Loop Before Visual Complexity

The highest-value part of the avatar feature is remembering and successfully
remediating mistakes. Build the reliable learning loop before investing heavily
in character animation.

## 2. Keep One Mistake History

Flashcards, lessons, tutor conversations, picture practice, and mock exams should
contribute to the same mistake history. Separate systems would produce duplicate
or contradictory review queues.

## 3. Use Active Recall Everywhere

Corrections should always lead to another attempt. Explanations alone often feel
helpful without producing durable recall.

## 4. Separate Practice From Assessment

The encouraging avatar belongs in learning and review. Timed mock exams should
remain neutral until the debrief.

## 5. Test Transfer, Not Only Repetition

Both features can create misleading success:

- The learner may memorize one correction prompt.
- The learner may remember a melody but not the word.

Always include new wording, unsung prompts, and conversation use in verification.

## 6. Start Songs With Reviewed Assets

Luxembourgish is a low-resource language. Automatically generated songs introduce
pronunciation and grammar risk. Begin with a small validated content pack, then
consider generation only after the product demonstrates better retention.

## 7. Keep Singing Optional

Songs can be memorable but may not suit every learner or environment. Normal
spoken audio and conventional flashcards should always remain available.

## 8. Expand Only After Delayed Recall Improves

Replay counts, avatar interactions, and enjoyment are useful signals, but the
main decision should depend on seven-day recall and successful use in new contexts.

---

# Overall Definition of Success

The combined feature set is successful when:

- Mistakes from across the app reliably enter one adaptive review system.
- The learner can see what is improving and what still needs work.
- The encouraging avatar increases completion without weakening exam realism.
- Incorrect AI corrections are not taught.
- Singing cards improve seven-day recall over comparable spoken cards.
- Learned words transfer to normal speech without music.
- Existing flashcard, tutor, review, and mock-exam experiences remain stable.

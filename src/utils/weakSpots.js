/**
 * Weak-Spots front-end helpers: turn a finished lesson into DETERMINISTIC skill
 * observations (the lesson knows its own skill, so no LLM tagging is needed), and
 * resolve a taxonomy skill's `teaches` pointer to an in-app remediation route.
 *
 * Mirrors the backend taxonomy ids in app/data/skills.json. Spoken/exam mistakes
 * are tagged server-side; this module only carries the lesson signal + routing.
 */
import { ai } from './aiApi';

// Exercise types that are actually GRADED (right/wrong). Concept cards, exam
// prompts and the exam hand-off always call onAnswer(true) and must NOT be
// counted as healing reps, or reading a lesson could auto-resolve a weak spot.
const GRADED_TYPES = new Set([
  'multiple_choice',
  'type_translation',
  'fill_blank',
  'listening',
  'sentence_builder',
  'speak',
  'matching_pairs',
]);

/**
 * The single taxonomy skill a lesson's graded items map onto, or null when the
 * lesson produces no gradeable signal (exam-topic lessons are speaking practice
 * with no right/wrong answers).
 *
 * - grammar lesson  -> its grammarId IS a taxonomy id ("n-rule" | "adjective-agreement")
 * - vocab lesson    -> "vocabulary-range"
 * - exam_topic      -> null (non-graded)
 */
export function lessonSkillId(lesson) {
  if (!lesson) return null;
  if (lesson.kind === 'grammar') return lesson.grammarId || null;
  if (lesson.kind === 'exam_topic') return null;
  return 'vocabulary-range';
}

/**
 * Build the deterministic observation batch for a completed lesson.
 *
 * @param {object} lesson    the curriculum lesson (kind/grammarId/topicId)
 * @param {object[]} exercises  the generated exercise objects (index-aligned)
 * @param {object[]} answers  useLessonStore.answers ({exerciseIndex,isCorrect,userAnswer,correctAnswer})
 * @returns {object[]} observations for aiApi.observeSkills (empty if nothing graded)
 */
export function buildLessonObservations(lesson, exercises, answers) {
  const skillId = lessonSkillId(lesson);
  if (!skillId || !Array.isArray(answers)) return [];

  const obs = [];
  for (const a of answers) {
    const ex = exercises?.[a.exerciseIndex];
    if (!ex || !GRADED_TYPES.has(ex.type)) continue;
    obs.push({
      skill_id: skillId,
      correct: !!a.isCorrect,
      source: 'lesson',
      verified: true, // deterministic source — verified by construction
      wrong: a.isCorrect ? '' : String(a.userAnswer ?? ''),
      correct_form: a.isCorrect ? '' : String(a.correctAnswer ?? ''),
    });
  }
  return obs;
}

/**
 * Fold a flashcard/review rating into the shared mistake ledger (brief:
 * "flashcards marked hard" are a mistake source). DETERMINISTIC + best-effort:
 *
 *   - 'hard'                       -> a vocabulary-range miss carrying the word
 *                                     (so Fix-My-Mistakes can drill that word)
 *   - 'good'/'easy' after a 'hard' -> ONE healing rep (the slip is recovering)
 *
 * Fire-and-forget: offline errors are swallowed by ai.observeSkills.
 */
export function reportCardRating(card, rating, prevRating) {
  if (!card?.luxembourgish) return;
  if (rating === 'hard') {
    ai.observeSkills([{
      skill_id: 'vocabulary-range',
      correct: false,
      source: 'flashcard',
      wrong: '',
      correct_form: card.luxembourgish,
      note: `flashcard: ${card.english || ''}`,
      verified: true,
    }]);
  } else if ((rating === 'good' || rating === 'easy') && prevRating === 'hard') {
    ai.observeSkills([{
      skill_id: 'vocabulary-range',
      correct: true,
      source: 'flashcard',
      verified: true,
    }]);
  }
}

/**
 * Resolve a taxonomy `teaches` pointer to an in-app route for the remediation
 * link. Phase 1 routes to the best EXISTING practice; Phase 2 will swap these
 * for generated "fix your weak spots" drills.
 */
export function resolveTeachesRoute(teaches) {
  if (!teaches || typeof teaches !== 'object') return '/tutor';
  switch (teaches.type) {
    case 'lesson':
      // Only n-rule + adjective-agreement have grammar lessons today; both live
      // under the grammar-essentials skill. Deep-link via the grammar tips page.
      return '/tips/grammar-essentials';
    case 'exam':
      return '/exam';
    case 'picture':
      return '/tutor'; // picture mode is chosen inside the tutor
    case 'review':
      return '/review';
    case 'tutor':
    default:
      return '/tutor';
  }
}

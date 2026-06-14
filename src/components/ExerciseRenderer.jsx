import { MultipleChoice } from './exercises/MultipleChoice';
import { TypeTranslation } from './exercises/TypeTranslation';
import { ListeningExercise } from './exercises/ListeningExercise';
import { MatchingPairs } from './exercises/MatchingPairs';
import { FillInBlank } from './exercises/FillInBlank';
import { SentenceBuilder } from './exercises/SentenceBuilder';
import { SpeakExercise } from './exercises/SpeakExercise';
import { ConceptCard, ExamHandoffCard } from './exercises/ConceptCard';
import { ExamPrompt } from './exercises/ExamPrompt';

/**
 * Shared exercise-type switch.
 *
 * Single source of truth for mapping an `exercise.type` to its renderer —
 * previously copy-pasted in LessonPage and ReviewPage (the Review copy was
 * even missing the `sentence_builder` case, silently falling back to
 * MultipleChoice for those). Every exercise component shares the exact same
 * prop contract: `{ exercise, onAnswer }`.
 *
 * Props:
 *   exercise: {
 *     type: 'multiple_choice' | 'type_translation' | 'listening'
 *         | 'matching_pairs' | 'fill_blank' | 'sentence_builder' | 'speak'
 *         | 'concept' | 'exam_prompt' | 'exam_handoff',
 *     ...exercise-specific fields (passed through verbatim to the renderer)
 *   }
 *   onAnswer: (isCorrect: boolean, userAnswer: any, correctAnswer: any) => void
 */
export function ExerciseRenderer({ exercise, onAnswer }) {
  switch (exercise.type) {
    case 'multiple_choice':
      return <MultipleChoice exercise={exercise} onAnswer={onAnswer} />;
    case 'type_translation':
      return <TypeTranslation exercise={exercise} onAnswer={onAnswer} />;
    case 'listening':
      return <ListeningExercise exercise={exercise} onAnswer={onAnswer} />;
    case 'matching_pairs':
      return <MatchingPairs exercise={exercise} onAnswer={onAnswer} />;
    case 'fill_blank':
      return <FillInBlank exercise={exercise} onAnswer={onAnswer} />;
    case 'sentence_builder':
      return <SentenceBuilder exercise={exercise} onAnswer={onAnswer} />;
    case 'speak':
      return <SpeakExercise exercise={exercise} onAnswer={onAnswer} />;
    // --- Non-vocab lesson types (grammar + exam topics). None carry a vocabId,
    // and the non-graded cards always call onAnswer(true), so they never cost a
    // heart and never touch SRS. ---
    case 'concept':
      return <ConceptCard exercise={exercise} onAnswer={onAnswer} />;
    case 'exam_prompt':
      return <ExamPrompt exercise={exercise} onAnswer={onAnswer} />;
    case 'exam_handoff':
      return <ExamHandoffCard exercise={exercise} onAnswer={onAnswer} />;
    default:
      return <MultipleChoice exercise={exercise} onAnswer={onAnswer} />;
  }
}

export default ExerciseRenderer;

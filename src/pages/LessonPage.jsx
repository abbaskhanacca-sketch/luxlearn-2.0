import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { X, Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLessonStore } from '../stores/useLessonStore';
import { useProgressStore } from '../stores/useProgressStore';
import {
  generateExercisesFromVocab,
  generateGrammarLesson,
  generateExamTopicLesson,
} from '../utils/exerciseGenerator';
import { ExerciseFeedback } from '../components/exercises/ExerciseFeedback';
import { ExerciseRenderer } from '../components/ExerciseRenderer';
import { Button, IconButton, StatPill } from '../components/ui';
import curriculum from '../data/curriculum.json';
import vocabData from '../data/data.json';
import grammarData from '../data/grammar.json';
import examTopicsData from '../data/examTopics.json';
import { isLessonUnlocked } from '../utils/progression';
import { ai } from '../utils/aiApi';
import { buildLessonObservations } from '../utils/weakSpots';

function formatEta(ms) {
  if (ms <= 0) return '';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function LessonPage() {
  const { skillId, lessonIndex } = useParams();
  const navigate = useNavigate();

  const {
    exercises,
    currentIndex,
    isComplete,
    startLesson,
    submitAnswer,
    nextExercise,
    getProgress,
    reset,
  } = useLessonStore();

  const {
    hearts, loseHeart, checkHeartRefill, refillHeartsWithGems, getHeartRefillEtaMs, gems,
    skillLevels, awardXp, updateStreak, awardGems, completeLesson, incrementPerfectLessons, updateCardProgress,
  } = useProgressStore();

  const [showFeedback, setShowFeedback] = useState(false);
  const [lastAnswer, setLastAnswer] = useState(null);
  const initializedRef = useRef(false);

  // Find the skill and lesson
  const skill = useMemo(
    () => curriculum.skills.find((s) => s.id === skillId),
    [skillId]
  );
  const lesson = skill?.lessons[parseInt(lessonIndex)];
  const skillIndex = curriculum.skills.findIndex((s) => s.id === skillId);

  // Initialize exercises on mount (guarding against locked lessons opened by URL)
  useEffect(() => {
    if (lesson && !initializedRef.current) {
      if (!isLessonUnlocked(curriculum, skillLevels, skillIndex, parseInt(lessonIndex))) {
        navigate('/', { replace: true });
        return;
      }
      // Branch on lesson kind: grammar + exam_topic lessons produce non-vocab
      // exercise sequences; everything else is the existing vocab path.
      let generated;
      if (lesson.kind === 'grammar') {
        generated = generateGrammarLesson(lesson.grammarId, grammarData);
      } else if (lesson.kind === 'exam_topic') {
        generated = generateExamTopicLesson(lesson.topicId, examTopicsData);
      } else {
        generated = generateExercisesFromVocab(
          lesson.vocabIds,
          vocabData.vocabulary
        );
      }
      // Guard: a content-less non-vocab lesson would otherwise strand the user
      // on a spinner. Bail home rather than starting an empty lesson.
      if (!generated || generated.length === 0) {
        navigate('/', { replace: true });
        return;
      }
      startLesson(generated, skillId, lesson.id);
      initializedRef.current = true;
    }
  }, [lesson, exercises, startLesson, skillId, skillIndex, lessonIndex, skillLevels, navigate]);

  // Refill hearts if the 4h timer elapsed since they were depleted.
  useEffect(() => {
    checkHeartRefill();
  }, [checkHeartRefill]);

  // Handle lesson completion
  useEffect(() => {
    if (isComplete && initializedRef.current) {
      const store = useLessonStore.getState();
      const isPerfect = store.isPerfect();

      // Award XP (base XP already counted by useLessonStore)
      awardXp(store.xpEarned + (isPerfect ? 20 : 0));
      awardGems(isPerfect ? 10 : 5);
      updateStreak();
      completeLesson(skillId, lesson.id);

      if (isPerfect) {
        incrementPerfectLessons();
      }

      // WEAK SPOTS: post this lesson's DETERMINISTIC skill observations (the
      // lesson knows its own skill — no LLM tagging needed). Fire-and-forget so
      // it never blocks the completion screen; offline errors are swallowed.
      const obs = buildLessonObservations(lesson, store.exercises, store.answers);
      if (obs.length) ai.observeSkills(obs);

      // Navigate to completion screen
      navigate('/lesson-complete', { replace: true });
    }
  }, [isComplete]);

  const handleAnswer = useCallback(
    (isCorrect, userAnswer, correctAnswer) => {
      submitAnswer(isCorrect, userAnswer, correctAnswer);
      if (!isCorrect) loseHeart(); // hearts are a shared, persisted resource
      setLastAnswer({ isCorrect, userAnswer, correctAnswer });
      setShowFeedback(true);

      // Update SRS for the vocab item
      const exercise = exercises[currentIndex];
      if (exercise?.vocabId) {
        updateCardProgress(exercise.vocabId, isCorrect ? 'good' : 'hard');
      }
    },
    [submitAnswer, loseHeart, exercises, currentIndex, updateCardProgress]
  );

  const handleContinue = useCallback(() => {
    setShowFeedback(false);
    setLastAnswer(null);

    if (hearts <= 0) {
      // Don't advance — show out of hearts
      return;
    }

    nextExercise();
  }, [nextExercise, hearts]);

  const handleGemRefill = useCallback(() => {
    if (refillHeartsWithGems()) {
      reset();
      initializedRef.current = false;
      setShowFeedback(false);
      setLastAnswer(null);
    }
  }, [refillHeartsWithGems, reset]);

  const handleClose = () => {
    if (confirm('Are you sure you want to quit this lesson? Your progress will be lost.')) {
      reset();
      navigate('/', { replace: true });
    }
  };

  const currentExercise = exercises[currentIndex];
  const progress = getProgress();
  const outOfHearts = hearts <= 0;

  // Loading
  if (!initializedRef.current || !currentExercise) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Out of hearts screen
  if (outOfHearts && showFeedback === false) {
    const eta = formatEta(getHeartRefillEtaMs());
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-8 text-center bg-background">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', duration: 0.5 }}
          className="text-display mb-6"
        >
          💔
        </motion.div>
        <h1 className="text-title font-extrabold text-content mb-2">
          Out of Hearts!
        </h1>
        <p className="text-content-muted mb-1">
          Hearts refill over time{eta ? ` (next in about ${eta})` : ''}.
        </p>
        <p className="text-footnote text-content-subtle mb-8">
          Practising in <b>Review</b> never costs hearts.
        </p>
        <div className="space-y-3 w-full max-w-xs">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleGemRefill}
            disabled={gems < 100}
          >
            Refill hearts · 💎 100
            <span className="text-caption font-normal opacity-90 ml-1">(you have {gems})</span>
          </Button>
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => {
              reset();
              navigate('/review', { replace: true });
            }}
          >
            Practise in Review
          </Button>
          <Button
            variant="ghost"
            size="md"
            fullWidth
            onClick={() => {
              reset();
              navigate('/', { replace: true });
            }}
          >
            Go Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header
        className="sticky top-0 z-20 frosted"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3 min-h-header">
          <IconButton label="Close lesson" variant="ghost" onClick={handleClose}>
            <X size={24} />
          </IconButton>

          {/* Progress bar */}
          <div className="flex-1 h-3 bg-surface-sunken rounded-pill overflow-hidden">
            <motion.div
              className="h-full bg-primary rounded-pill"
              animate={{
                width: `${Math.max(progress * 100, 3)}%`,
              }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            />
          </div>

          {/* Hearts */}
          <StatPill
            tone="heart"
            icon={
              <Heart
                size={18}
                className={hearts > 0 ? 'fill-heart' : 'text-content-faint'}
              />
            }
            value={hearts}
            animateOnChange
            label={`${hearts} hearts`}
          />
        </div>
      </header>

      {/* Exercise content */}
      <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.2 }}
            className="flex-1 flex flex-col"
          >
            {!showFeedback && (
              <ExerciseRenderer exercise={currentExercise} onAnswer={handleAnswer} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Feedback overlay */}
      <AnimatePresence>
        {showFeedback && lastAnswer && (
          <ExerciseFeedback
            isCorrect={lastAnswer.isCorrect}
            correctAnswer={lastAnswer.correctAnswer}
            onContinue={handleContinue}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

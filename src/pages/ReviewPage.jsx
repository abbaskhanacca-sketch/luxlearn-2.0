import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dumbbell, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useProgressStore } from '../stores/useProgressStore';
import { useAppStore } from '../stores/useAppStore';
import { generateExercisesFromVocab } from '../utils/exerciseGenerator';
import { ExerciseFeedback } from '../components/exercises/ExerciseFeedback';
import { ExerciseRenderer } from '../components/ExerciseRenderer';
import { ScreenHeader, Button, IconButton } from '../components/ui';
import { reportCardRating } from '../utils/weakSpots';
import data from '../data/data.json';

const REVIEW_SESSION_SIZE = 10;
const XP_PER_CORRECT = 5;
const XP_SESSION_BONUS = 30;

export function ReviewPage() {
  const navigate = useNavigate();
  const { cardProgress, getDueCards, awardXp, updateStreak, updateCardProgress, awardGems } = useProgressStore();
  const { soundEnabled } = useAppStore();

  const [sessionStarted, setSessionStarted] = useState(false);
  const [exercises, setExercises] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [showFeedback, setShowFeedback] = useState(false);
  const [lastAnswer, setLastAnswer] = useState(null);
  const [sessionComplete, setSessionComplete] = useState(false);

  // Get due cards
  const dueCards = useMemo(() => {
    return getDueCards(data.vocabulary);
  }, [getDueCards]);

  // Get words sorted by priority (hard > low review count > approaching due)
  const prioritizedCards = useMemo(() => {
    return [...dueCards].sort((a, b) => {
      const aProgress = cardProgress[a.id];
      const bProgress = cardProgress[b.id];

      // New cards first
      if (!aProgress && bProgress) return -1;
      if (aProgress && !bProgress) return 1;
      if (!aProgress && !bProgress) return 0;

      // Hard-rated cards first
      if (aProgress.rating === 'hard' && bProgress.rating !== 'hard') return -1;
      if (aProgress.rating !== 'hard' && bProgress.rating === 'hard') return 1;

      // Lower review count first
      return (aProgress.reviewCount || 0) - (bProgress.reviewCount || 0);
    });
  }, [dueCards, cardProgress]);

  const startSession = useCallback(() => {
    const sessionCards = prioritizedCards.slice(0, REVIEW_SESSION_SIZE);
    if (sessionCards.length === 0) return;

    const generated = generateExercisesFromVocab(
      sessionCards.map((c) => c.id),
      data.vocabulary,
      { maxExercises: sessionCards.length, reviewMode: true }
    );

    setExercises(generated);
    setCurrentIndex(0);
    setCorrectCount(0);
    setTotalAnswered(0);
    setShowFeedback(false);
    setLastAnswer(null);
    setSessionComplete(false);
    setSessionStarted(true);
  }, [prioritizedCards]);

  const handleAnswer = useCallback(
    (isCorrect, userAnswer, correctAnswer) => {
      setLastAnswer({ isCorrect, userAnswer, correctAnswer });
      setShowFeedback(true);
      setTotalAnswered((p) => p + 1);
      if (isCorrect) {
        setCorrectCount((p) => p + 1);
        awardXp(XP_PER_CORRECT);
      }

      // Update SRS progress for the vocab item (+ the shared mistake ledger:
      // a miss is a vocabulary-range slip, recovery after 'hard' heals it).
      const exercise = exercises[currentIndex];
      if (exercise?.vocabId) {
        const card = data.vocabulary.find((v) => v.id === exercise.vocabId);
        reportCardRating(card, isCorrect ? 'good' : 'hard', cardProgress[exercise.vocabId]?.rating);
        updateCardProgress(exercise.vocabId, isCorrect ? 'good' : 'hard');
      }
    },
    [exercises, currentIndex, awardXp, updateCardProgress, cardProgress]
  );

  const handleContinue = useCallback(() => {
    setShowFeedback(false);
    setLastAnswer(null);

    if (currentIndex < exercises.length - 1) {
      setCurrentIndex((p) => p + 1);
    } else {
      // Session complete
      awardXp(XP_SESSION_BONUS);
      awardGems(5);
      updateStreak();
      setSessionComplete(true);
    }
  }, [currentIndex, exercises.length, awardXp, awardGems, updateStreak]);

  const currentExercise = exercises[currentIndex];

  // Landing screen — not started yet
  if (!sessionStarted) {
    return (
      <div>
        <ScreenHeader title="Review" subtitle="Practice words that need review" />

        <main className="max-w-2xl mx-auto px-4 py-8 flex flex-col items-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', duration: 0.5 }}
            className="w-20 h-20 rounded-2xl bg-info-soft flex items-center justify-center mb-6"
          >
            <Dumbbell size={36} className="text-info" />
          </motion.div>

          {prioritizedCards.length > 0 ? (
            <>
              <h2 className="text-headline font-extrabold text-content mb-2">
                {prioritizedCards.length} words to review
              </h2>
              <p className="text-content-muted mb-8 text-center">
                Practice words across all chapters that need reinforcement.
              </p>
              <Button
                variant="primary"
                size="lg"
                onClick={startSession}
                className="w-full max-w-xs"
              >
                Start Review ({Math.min(prioritizedCards.length, REVIEW_SESSION_SIZE)} words)
              </Button>
            </>
          ) : (
            <>
              <h2 className="text-headline font-extrabold text-content mb-2">
                All caught up!
              </h2>
              <p className="text-content-muted mb-8 text-center">
                No words need review right now. Complete some lessons to add words
                to your review queue.
              </p>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => navigate('/')}
                className="w-full max-w-xs"
              >
                Go to Lessons
              </Button>
            </>
          )}
        </main>
      </div>
    );
  }

  // Session complete screen
  if (sessionComplete) {
    const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
    const totalXp = correctCount * XP_PER_CORRECT + XP_SESSION_BONUS;

    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center bg-gradient-to-b from-info-soft to-background">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', duration: 0.6 }}
          className="text-display mb-6"
        >
          💪
        </motion.div>
        <h1 className="text-title font-extrabold text-content mb-2">
          Review Complete!
        </h1>
        <p className="text-content-muted mb-8">
          Great job reinforcing your vocabulary.
        </p>

        <div className="flex items-center gap-6 mb-8">
          <div className="text-center">
            <p className="text-headline font-extrabold text-info">+{totalXp}</p>
            <p className="text-footnote text-content-subtle">XP Earned</p>
          </div>
          <div className="w-px h-10 bg-border" />
          <div className="text-center">
            <p className="text-headline font-extrabold text-success">{accuracy}%</p>
            <p className="text-footnote text-content-subtle">Accuracy</p>
          </div>
        </div>

        <Button
          variant="primary"
          size="lg"
          onClick={() => {
            setSessionStarted(false);
            setSessionComplete(false);
          }}
          className="w-full max-w-xs"
        >
          Continue
        </Button>
      </div>
    );
  }

  // Active review session
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header with progress */}
      <header
        className="sticky top-0 z-20 frosted"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-4 min-h-header">
          <IconButton
            label="Close review session"
            variant="ghost"
            onClick={() => {
              if (confirm('Quit review session?')) {
                setSessionStarted(false);
              }
            }}
          >
            <X size={24} />
          </IconButton>
          <div className="flex-1 h-3 bg-surface-sunken rounded-pill overflow-hidden">
            <motion.div
              className="h-full bg-info rounded-pill"
              animate={{ width: `${((currentIndex + 1) / exercises.length) * 100}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          <span className="text-footnote text-content-muted font-bold tabular-nums">
            {currentIndex + 1}/{exercises.length}
          </span>
        </div>
      </header>

      {/* Exercise */}
      <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-6">
        {currentExercise && !showFeedback && (
          <ExerciseRenderer exercise={currentExercise} onAnswer={handleAnswer} />
        )}
      </main>

      {/* Feedback */}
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

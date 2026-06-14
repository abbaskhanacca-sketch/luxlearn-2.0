import { motion } from 'framer-motion';
import { CheckCircle2, XCircle } from 'lucide-react';
import { playSound } from '../../utils/soundEffects';
import { useAppStore } from '../../stores/useAppStore';
import { useEffect } from 'react';
import { Button } from '../ui';

export function ExerciseFeedback({ isCorrect, correctAnswer, onContinue }) {
  const soundEnabled = useAppStore((s) => s.soundEnabled);

  useEffect(() => {
    if (soundEnabled) {
      playSound(isCorrect ? 'correct' : 'incorrect');
    }
  }, [isCorrect, soundEnabled]);

  return (
    <motion.div
      role="alert"
      aria-live="assertive"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 26, stiffness: 320 }}
      className={`fixed bottom-0 left-0 right-0 z-50 p-6 safe-area-bottom border-t-2 ${
        isCorrect
          ? 'bg-success-soft border-success'
          : 'bg-danger-soft border-danger'
      }`}
    >
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-3">
          {/* Icon with reward feel: correct = pop + burst ring, incorrect = shake */}
          <div className="relative flex items-center justify-center">
            {isCorrect && (
              <motion.span
                aria-hidden="true"
                className="absolute inset-0 rounded-full border-2 border-success"
                initial={{ scale: 0.6, opacity: 0.7 }}
                animate={{ scale: 2.1, opacity: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
              />
            )}
            <motion.span
              initial={isCorrect ? { scale: 0, rotate: -25 } : { x: 0 }}
              animate={
                isCorrect
                  ? { scale: 1, rotate: 0 }
                  : { x: [0, -7, 7, -5, 5, 0] }
              }
              transition={
                isCorrect
                  ? { type: 'spring', stiffness: 520, damping: 14 }
                  : { duration: 0.4 }
              }
              className="flex items-center justify-center"
            >
              {isCorrect ? (
                <CheckCircle2 size={30} className="text-success" />
              ) : (
                <XCircle size={30} className="text-danger" />
              )}
            </motion.span>
          </div>

          <motion.span
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.08 }}
            className={`text-subtitle font-extrabold ${
              isCorrect ? 'text-success' : 'text-danger'
            }`}
          >
            {isCorrect ? 'Correct!' : 'Incorrect'}
          </motion.span>
        </div>

        {!isCorrect && correctAnswer && (
          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="text-footnote text-danger mb-4"
          >
            Correct answer:{' '}
            <span className="font-extrabold" lang="lb">{correctAnswer}</span>
          </motion.p>
        )}

        <Button
          variant={isCorrect ? 'primary' : 'danger'}
          size="lg"
          fullWidth
          onClick={onContinue}
        >
          Continue
        </Button>
      </div>
    </motion.div>
  );
}

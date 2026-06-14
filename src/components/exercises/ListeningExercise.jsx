import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Volume2, RotateCcw } from 'lucide-react';
import { playPhraseAudio } from '../../utils/audioUtils';

export function ListeningExercise({ exercise, onAnswer }) {
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);

  // Auto-play audio on mount; if it can't play, reveal a written fallback.
  useEffect(() => {
    const timer = setTimeout(() => {
      playPhraseAudio(exercise.phrase).then((ok) => setAudioFailed(!ok));
    }, 300);
    return () => clearTimeout(timer);
  }, [exercise.phrase]);

  const handleReplay = () => {
    setAudioFailed(false);
    playPhraseAudio(exercise.phrase).then((ok) => setAudioFailed(!ok));
  };

  const handleSelect = (index) => {
    if (answered) return;

    setSelectedIndex(index);
    setAnswered(true);

    const selected = exercise.options[index];
    // If the audio never played, the item couldn't be done as intended — don't
    // cost a heart for it (pass through as correct for scoring purposes).
    const isCorrect = audioFailed ? true : selected.isCorrect;

    setTimeout(() => {
      onAnswer(isCorrect, selected.text, exercise.correctAnswer);
    }, 600);
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Prompt label */}
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
        {exercise.promptLabel}
      </p>

      {/* Audio player */}
      <div className="flex items-center gap-4 mb-8">
        <motion.button
          onClick={handleReplay}
          className="w-16 h-16 rounded-2xl bg-blue-500 flex items-center justify-center text-white shadow-lg hover:bg-blue-600 transition-colors"
          whileTap={{ scale: 0.95 }}
          aria-label="Play audio"
        >
          <Volume2 size={28} />
        </motion.button>
        <div>
          <p className="text-lg font-bold text-gray-900 dark:text-white">
            Listen and choose
          </p>
          <button
            onClick={handleReplay}
            className="flex items-center gap-1 text-sm text-blue-500 hover:text-blue-600 transition-colors"
          >
            <RotateCcw size={14} />
            Replay
          </button>
        </div>
      </div>

      {/* Written fallback when audio can't play (no dead-end, no heart penalty) */}
      {audioFailed && (
        <div className="mb-6 -mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-sm">
          🔇 Audio unavailable — read it instead: <b lang="lb">{exercise.phrase}</b>
        </div>
      )}

      {/* Options */}
      <div className="space-y-3">
        {exercise.options.map((option, index) => {
          let bgClass =
            'bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 hover:border-blue-400 dark:hover:border-blue-500';

          if (answered) {
            if (option.isCorrect) {
              bgClass = 'bg-green-50 dark:bg-green-900/20 border-2 border-green-500';
            } else if (index === selectedIndex && !option.isCorrect) {
              bgClass = 'bg-red-50 dark:bg-red-900/20 border-2 border-red-500';
            } else {
              bgClass =
                'bg-gray-50 dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 opacity-50';
            }
          }

          return (
            <motion.button
              key={index}
              onClick={() => handleSelect(index)}
              disabled={answered}
              className={`w-full p-4 rounded-2xl text-left text-base font-medium transition-all duration-200 ${bgClass}`}
              whileTap={answered ? {} : { scale: 0.98 }}
              animate={
                answered && index === selectedIndex && !option.isCorrect
                  ? { x: [0, -8, 8, -4, 4, 0] }
                  : answered && option.isCorrect
                  ? { scale: [1, 1.02, 1] }
                  : {}
              }
              transition={{ duration: 0.4 }}
            >
              <span
                className={
                  answered && option.isCorrect
                    ? 'text-green-700 dark:text-green-300'
                    : answered && index === selectedIndex && !option.isCorrect
                    ? 'text-red-700 dark:text-red-300'
                    : 'text-gray-800 dark:text-gray-200'
                }
              >
                {option.text}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

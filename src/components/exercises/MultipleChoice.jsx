import { useState } from 'react';
import { motion } from 'framer-motion';
import { Volume2 } from 'lucide-react';
import { playPhraseAudio } from '../../utils/audioUtils';

export function MultipleChoice({ exercise, onAnswer }) {
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [answered, setAnswered] = useState(false);

  const handleSelect = (index) => {
    if (answered) return;

    setSelectedIndex(index);
    setAnswered(true);

    const selected = exercise.options[index];
    const isCorrect = selected.isCorrect;

    // Play audio for the correct answer if it's a Luxembourgish word
    if (exercise.direction === 'en_to_lb') {
      playPhraseAudio(exercise.correctAnswer);
    }

    // Small delay so user sees the visual feedback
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

      {/* Prompt */}
      <div className="flex items-center gap-3 mb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          {exercise.prompt}
        </h2>
        {exercise.direction === 'lb_to_en' && (
          <button
            onClick={() => playPhraseAudio(exercise.prompt)}
            className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
            aria-label="Play audio"
          >
            <Volume2 size={18} />
          </button>
        )}
      </div>

      {/* Options */}
      <div className="space-y-3">
        {exercise.options.map((option, index) => {
          let bgClass = 'bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 hover:border-blue-400 dark:hover:border-blue-500';

          if (answered) {
            if (option.isCorrect) {
              bgClass = 'bg-green-50 dark:bg-green-900/20 border-2 border-green-500';
            } else if (index === selectedIndex && !option.isCorrect) {
              bgClass = 'bg-red-50 dark:bg-red-900/20 border-2 border-red-500';
            } else {
              bgClass = 'bg-gray-50 dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 opacity-50';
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
              <span className={answered && option.isCorrect ? 'text-green-700 dark:text-green-300' : answered && index === selectedIndex && !option.isCorrect ? 'text-red-700 dark:text-red-300' : 'text-gray-800 dark:text-gray-200'}>
                {option.text}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

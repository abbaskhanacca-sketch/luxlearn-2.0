import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { normalizeAnswer } from '../../utils/fuzzyMatch';

export function SentenceBuilder({ exercise, onAnswer }) {
  const [placedWords, setPlacedWords] = useState([]);
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  const allPlaced = placedWords.length === exercise.scrambledWords.length;

  const handlePlaceWord = (wordIndex) => {
    if (answered) return;
    setPlacedWords((prev) => [...prev, wordIndex]);
  };

  const handleRemoveWord = (position) => {
    if (answered) return;
    setPlacedWords((prev) => prev.filter((_, i) => i !== position));
  };

  // Explicit Check — no auto-submit on the last tile, so a misplaced word is
  // recoverable. Grading is tolerant of punctuation/spacing differences.
  const handleCheck = () => {
    if (answered || !allPlaced) return;
    const builtSentence = placedWords.map((i) => exercise.scrambledWords[i]).join(' ');
    const correct =
      normalizeAnswer(builtSentence) === normalizeAnswer(exercise.correctSentence);
    setIsCorrect(correct);
    setAnswered(true);
    setTimeout(() => onAnswer(correct, builtSentence, exercise.correctSentence), 600);
  };

  return (
    <div className="flex flex-col flex-1">
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
        {exercise.promptLabel}
      </p>

      {/* English hint */}
      <p className="text-lg font-bold text-gray-900 dark:text-white mb-6">
        "{exercise.englishHint}"
      </p>

      {/* Built sentence area */}
      <div
        className={`min-h-[64px] p-4 rounded-2xl border-2 mb-6 flex flex-wrap gap-2 items-center transition-colors duration-300 ${
          !answered
            ? 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
            : isCorrect
            ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
            : 'border-red-500 bg-red-50 dark:bg-red-900/20'
        }`}
      >
        <AnimatePresence>
          {placedWords.length === 0 && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-gray-400 dark:text-gray-500 text-sm"
            >
              Tap words below to build the sentence...
            </motion.span>
          )}
          {placedWords.map((wordIndex, position) => (
            <motion.button
              key={`${wordIndex}-${position}`}
              initial={{ opacity: 0, scale: 0.8, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={() => handleRemoveWord(position)}
              disabled={answered}
              className={`px-3.5 py-2 rounded-xl font-medium text-sm transition-all duration-200 ${
                answered && isCorrect
                  ? 'bg-green-200 dark:bg-green-800 text-green-800 dark:text-green-200'
                  : answered && !isCorrect
                  ? 'bg-red-200 dark:bg-red-800 text-red-800 dark:text-red-200'
                  : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900/60 cursor-pointer'
              }`}
            >
              {exercise.scrambledWords[wordIndex]}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      {/* Available words */}
      <div className="flex flex-wrap justify-center gap-2">
        {exercise.scrambledWords.map((word, index) => {
          const isPlaced = placedWords.includes(index);
          return (
            <motion.button
              key={index}
              onClick={() => handlePlaceWord(index)}
              disabled={isPlaced || answered}
              className={`px-4 py-2.5 rounded-xl font-medium text-sm border-2 transition-all duration-200 ${
                isPlaced
                  ? 'border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 text-gray-300 dark:text-gray-600'
                  : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 hover:border-blue-400 dark:hover:border-blue-500 shadow-sm'
              }`}
              whileTap={isPlaced || answered ? {} : { scale: 0.95 }}
              layout
            >
              {word}
            </motion.button>
          );
        })}
      </div>

      {/* Explicit Check — only submits when you choose to */}
      {!answered && (
        <button
          onClick={handleCheck}
          disabled={!allPlaced}
          className={`mt-6 w-full py-4 rounded-2xl font-semibold text-base transition-all duration-200 ${
            allPlaced
              ? 'bg-blue-500 text-white shadow-lg hover:bg-blue-600 active:scale-[0.98]'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600'
          }`}
        >
          Check
        </button>
      )}
    </div>
  );
}

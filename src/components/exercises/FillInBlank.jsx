import { useState } from 'react';
import { motion } from 'framer-motion';

export function FillInBlank({ exercise, onAnswer }) {
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [answered, setAnswered] = useState(false);

  const handleSelect = (index) => {
    if (answered) return;

    setSelectedIndex(index);
    setAnswered(true);

    const selected = exercise.options[index];
    const isCorrect = selected.isCorrect;

    setTimeout(() => {
      onAnswer(isCorrect, selected.text, exercise.correctAnswer);
    }, 600);
  };

  const selectedOption = selectedIndex !== null ? exercise.options[selectedIndex] : null;

  // Replace ___ with the selected word or blank
  const sentenceParts = exercise.sentence.split('___');

  return (
    <div className="flex flex-col flex-1">
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
        {exercise.promptLabel}
      </p>

      {/* Sentence with blank */}
      <div className="mb-8 p-6 rounded-2xl bg-white dark:bg-gray-800 border-2 border-gray-100 dark:border-gray-700">
        <p className="text-xl font-medium text-gray-800 dark:text-gray-200 text-center leading-relaxed">
          {sentenceParts[0]}
          <span
            className={`inline-block min-w-[80px] mx-1 px-3 py-1 rounded-lg border-b-2 text-center font-bold ${
              !selectedOption
                ? 'border-gray-300 dark:border-gray-600 text-gray-400'
                : answered && selectedOption.isCorrect
                ? 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                : answered && !selectedOption.isCorrect
                ? 'border-red-500 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                : 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
            }`}
          >
            {selectedOption ? selectedOption.text : '___'}
          </span>
          {sentenceParts[1] || ''}
        </p>
      </div>

      {/* Word chips */}
      <div className="flex flex-wrap justify-center gap-3">
        {exercise.options.map((option, index) => {
          let chipClass =
            'bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:border-blue-400 dark:hover:border-blue-500 shadow-sm';

          if (answered) {
            if (option.isCorrect) {
              chipClass =
                'bg-green-50 dark:bg-green-900/20 border-2 border-green-500 text-green-700 dark:text-green-300';
            } else if (index === selectedIndex) {
              chipClass =
                'bg-red-50 dark:bg-red-900/20 border-2 border-red-500 text-red-700 dark:text-red-300';
            } else {
              chipClass =
                'bg-gray-50 dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-600';
            }
          } else if (index === selectedIndex) {
            chipClass =
              'bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-500 text-blue-700 dark:text-blue-300';
          }

          return (
            <motion.button
              key={index}
              onClick={() => handleSelect(index)}
              disabled={answered}
              className={`px-5 py-2.5 rounded-xl font-medium text-base transition-all duration-200 ${chipClass}`}
              whileTap={answered ? {} : { scale: 0.95 }}
              animate={
                answered && index === selectedIndex && !option.isCorrect
                  ? { x: [0, -4, 4, -2, 2, 0] }
                  : {}
              }
            >
              {option.text}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

import { create } from 'zustand';

export const useLessonStore = create((set, get) => ({
  exercises: [],
  currentIndex: 0,
  correctCount: 0,
  totalAnswered: 0,
  xpEarned: 0,
  startTime: null,
  isComplete: false,
  answers: [],
  skillId: null,
  lessonId: null,

  // Initialize a new lesson
  startLesson: (exercises, skillId, lessonId) => {
    set({
      exercises,
      currentIndex: 0,
      correctCount: 0,
      totalAnswered: 0,
      xpEarned: 0,
      startTime: Date.now(),
      isComplete: false,
      answers: [],
      skillId,
      lessonId,
    });
  },

  // Record an answer and advance
  submitAnswer: (isCorrect, userAnswer, correctAnswer) => {
    set((state) => {
      const newXp = isCorrect ? state.xpEarned + 10 : state.xpEarned;
      const newCorrect = isCorrect ? state.correctCount + 1 : state.correctCount;

      return {
        xpEarned: newXp,
        correctCount: newCorrect,
        totalAnswered: state.totalAnswered + 1,
        answers: [
          ...state.answers,
          {
            exerciseIndex: state.currentIndex,
            isCorrect,
            userAnswer,
            correctAnswer,
          },
        ],
      };
    });
  },

  // Advance to next exercise
  nextExercise: () => {
    const { currentIndex, exercises } = get();
    if (currentIndex < exercises.length - 1) {
      set({ currentIndex: currentIndex + 1 });
    } else {
      // Lesson complete — add completion bonus
      set((state) => ({
        isComplete: true,
        xpEarned: state.xpEarned + 50,
      }));
    }
  },

  // Get current exercise
  getCurrentExercise: () => {
    const { exercises, currentIndex } = get();
    return exercises[currentIndex] || null;
  },

  // Get progress fraction
  getProgress: () => {
    const { totalAnswered, exercises } = get();
    return exercises.length > 0 ? totalAnswered / exercises.length : 0;
  },

  // Get accuracy
  getAccuracy: () => {
    const { correctCount, totalAnswered } = get();
    return totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
  },

  // Get time spent in seconds
  getTimeSpent: () => {
    const { startTime } = get();
    if (!startTime) return 0;
    return Math.round((Date.now() - startTime) / 1000);
  },

  // Check if lesson is perfect (no mistakes)
  isPerfect: () => {
    const { correctCount, totalAnswered } = get();
    return totalAnswered > 0 && correctCount === totalAnswered;
  },

  // Reset
  reset: () => {
    set({
      exercises: [],
      currentIndex: 0,
      correctCount: 0,
      totalAnswered: 0,
      xpEarned: 0,
      startTime: null,
      isComplete: false,
      answers: [],
      skillId: null,
      lessonId: null,
    });
  },
}));

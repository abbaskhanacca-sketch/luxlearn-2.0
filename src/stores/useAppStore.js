import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAppStore = create(
  persist(
    (set) => ({
      // Preferences
      autoPlayAudio: true,
      soundEnabled: true,
      darkMode: false,
      dailyGoal: 20, // 10, 20, 30, 50

      // Onboarding
      hasCompletedOnboarding: false,

      // Actions
      setAutoPlayAudio: (value) => set({ autoPlayAudio: value }),
      setSoundEnabled: (value) => set({ soundEnabled: value }),
      setDarkMode: (value) => {
        document.documentElement.classList.toggle('dark', value);
        set({ darkMode: value });
      },
      setDailyGoal: (value) => set({ dailyGoal: value }),
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
    }),
    {
      name: 'luxlearn_app',
      onRehydrateStorage: () => (state) => {
        // Apply dark mode on rehydration
        if (state?.darkMode) {
          document.documentElement.classList.add('dark');
        }
      },
    }
  )
);

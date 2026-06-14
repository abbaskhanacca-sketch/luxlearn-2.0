import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { srsNextStage, srsNextReviewAt, filterDueCards } from '../utils/srs';

const HEART_REFILL_MS = 4 * 60 * 60 * 1000; // 4 hours

export const useProgressStore = create(
  persist(
    (set, get) => ({
      // Card-level SRS progress (migrated from useProgress hook)
      cardProgress: {},

      // Gamification
      xp: 0,
      todayXp: 0,
      lastXpDate: null, // ISO date the todayXp counter belongs to
      // NOTE: dailyGoal lives in useAppStore (it's a user preference set in
      // Settings/Onboarding). Read it from there — do NOT add a copy here, or
      // the goal-reached banner/sound will drift from the value the user chose.
      streak: 0,
      lastActiveDate: null,
      streakFreezes: 1,
      gems: 0,
      hearts: 5,
      lastHeartRefill: null,
      skillLevels: {},
      achievements: [],
      totalLessonsCompleted: 0,
      totalWordsLearned: 0,
      perfectLessons: 0,
      activeDays: [], // ISO date strings for streak calendar

      // === Card Progress Actions ===

      updateCardProgress: (cardId, rating) => {
        const now = Date.now();

        set((state) => {
          const prev = state.cardProgress[cardId];
          const reviewCount = (prev?.reviewCount || 0) + 1;
          // Climb the escalating SRS ladder (grows on 'good'/'easy', resets on
          // 'hard') instead of a fixed per-rating interval.
          const stage = srsNextStage(prev?.stage, rating);
          const nextReview = srsNextReviewAt(stage, now);
          // Mastery is reachable through normal lessons/review (repeated 'good'),
          // fast-tracked by 'easy', and STICKY (a later slip doesn't un-learn it).
          const newlyMastered =
            (rating === 'easy' && reviewCount >= 2) ||
            (rating === 'good' && reviewCount >= 3);
          const mastered = prev?.mastered || newlyMastered;

          const wasLearned = prev?.mastered;
          const newWordsLearned =
            mastered && !wasLearned
              ? state.totalWordsLearned + 1
              : state.totalWordsLearned;

          return {
            cardProgress: {
              ...state.cardProgress,
              [cardId]: {
                lastReview: now,
                nextReview,
                rating,
                reviewCount,
                stage,
                mastered,
              },
            },
            totalWordsLearned: newWordsLearned,
          };
        });
      },

      // Cards the learner has ALREADY encountered and are now due. A never-seen
      // card is NOT due here (new words enter via lessons, not the review flood),
      // so a fresh account is "All caught up!" and the count is always honest.
      getDueCards: (cards) => filterDueCards(cards, get().cardProgress, Date.now()),

      getChapterStats: (cards) => {
        const { cardProgress } = get();
        let mastered = 0;
        let learning = 0;
        let newCards = 0;

        cards.forEach((card) => {
          const cp = cardProgress[card.id];
          if (!cp) newCards++;
          else if (cp.mastered) mastered++;
          else learning++;
        });

        return { total: cards.length, mastered, learning, newCards };
      },

      resetChapterProgress: (cards) => {
        set((state) => {
          const newProgress = { ...state.cardProgress };
          cards.forEach((card) => delete newProgress[card.id]);
          return { cardProgress: newProgress };
        });
      },

      resetAllProgress: () => {
        set({
          cardProgress: {},
          xp: 0,
          todayXp: 0,
          lastXpDate: null,
          streak: 0,
          lastActiveDate: null,
          streakFreezes: 1,
          gems: 0,
          hearts: 5,
          lastHeartRefill: null,
          skillLevels: {},
          achievements: [],
          totalLessonsCompleted: 0,
          totalWordsLearned: 0,
          perfectLessons: 0,
          activeDays: [],
        });
      },

      // === XP Actions ===

      awardXp: (amount) => {
        set((state) => {
          const today = new Date().toISOString().split('T')[0];
          const isSameDay = state.lastXpDate === today;
          return {
            xp: state.xp + amount,
            todayXp: isSameDay ? state.todayXp + amount : amount,
            lastXpDate: today,
          };
        });
      },

      // Reset the daily-goal counter when a new day has started. Call on app/Home
      // mount so the ring doesn't show yesterday's stale "Goal reached!".
      refreshDaily: () => {
        const today = new Date().toISOString().split('T')[0];
        if (get().lastXpDate !== today) {
          set({ todayXp: 0, lastXpDate: today });
        }
      },

      // === Streak Actions ===

      updateStreak: () => {
        set((state) => {
          const today = new Date().toISOString().split('T')[0];
          if (state.lastActiveDate === today) {
            return {}; // Already active today
          }

          const yesterday = new Date(Date.now() - 86400000)
            .toISOString()
            .split('T')[0];
          let newStreak = state.streak;
          let newFreezes = state.streakFreezes;

          const dayBefore = new Date(Date.now() - 2 * 86400000)
            .toISOString()
            .split('T')[0];

          if (state.lastActiveDate === yesterday) {
            // Active yesterday → streak continues.
            newStreak += 1;
          } else if (state.lastActiveDate === dayBefore && newFreezes > 0) {
            // Exactly ONE missed day, covered by a streak freeze → continuity kept.
            newFreezes -= 1;
            newStreak += 1;
          } else {
            // No prior date, or too many missed days with no freeze → start fresh.
            newStreak = 1;
          }

          const newActiveDays = [...state.activeDays];
          if (!newActiveDays.includes(today)) {
            newActiveDays.push(today);
            // Keep last 365 days only
            if (newActiveDays.length > 365) {
              newActiveDays.shift();
            }
          }

          return {
            streak: newStreak,
            lastActiveDate: today,
            streakFreezes: newFreezes,
            activeDays: newActiveDays,
          };
        });
      },

      // === Hearts Actions ===

      loseHeart: () => {
        set((state) => {
          const hearts = Math.max(0, state.hearts - 1);
          // Start the refill clock the moment we first drop below full.
          const lastHeartRefill =
            state.lastHeartRefill ?? (hearts < 5 ? Date.now() : null);
          return { hearts, lastHeartRefill };
        });
      },

      refillHearts: () => {
        set({ hearts: 5, lastHeartRefill: null });
      },

      checkHeartRefill: () => {
        const { lastHeartRefill, hearts } = get();
        if (hearts < 5 && lastHeartRefill && Date.now() - lastHeartRefill >= HEART_REFILL_MS) {
          set({ hearts: 5, lastHeartRefill: null });
        }
      },

      // Milliseconds until hearts auto-refill (0 if full or no clock running).
      getHeartRefillEtaMs: () => {
        const { lastHeartRefill, hearts } = get();
        if (hearts >= 5 || !lastHeartRefill) return 0;
        return Math.max(0, HEART_REFILL_MS - (Date.now() - lastHeartRefill));
      },

      refillHeartsWithGems: () => {
        const { gems } = get();
        if (gems >= 100) {
          set({ hearts: 5, gems: gems - 100, lastHeartRefill: null });
          return true;
        }
        return false;
      },

      // === Gems Actions ===

      awardGems: (amount) => {
        set((state) => ({ gems: state.gems + amount }));
      },

      // === Skill Level Actions ===

      completeLesson: (skillId, lessonId) => {
        set((state) => {
          const current = state.skillLevels[skillId] || {
            level: 0,
            lessonsCompleted: [],
          };
          const lessonsCompleted = current.lessonsCompleted.includes(lessonId)
            ? current.lessonsCompleted
            : [...current.lessonsCompleted, lessonId];

          return {
            skillLevels: {
              ...state.skillLevels,
              [skillId]: { ...current, lessonsCompleted },
            },
            totalLessonsCompleted: state.totalLessonsCompleted + 1,
          };
        });
      },

      // === Achievement Actions ===

      unlockAchievement: (achievementId) => {
        set((state) => {
          if (state.achievements.includes(achievementId)) return {};
          return { achievements: [...state.achievements, achievementId] };
        });
      },

      incrementPerfectLessons: () => {
        set((state) => ({ perfectLessons: state.perfectLessons + 1 }));
      },
    }),
    {
      name: 'luxlearn_progress_v2',
      version: 1,
      migrate: (persistedState, version) => {
        if (version === 0) {
          // Migrate from old localStorage format
          try {
            const oldProgress = localStorage.getItem('luxlearn_progress');
            if (oldProgress) {
              const parsed = JSON.parse(oldProgress);
              return { ...persistedState, cardProgress: parsed };
            }
          } catch {
            // ignore
          }
        }
        return persistedState;
      },
    }
  )
);

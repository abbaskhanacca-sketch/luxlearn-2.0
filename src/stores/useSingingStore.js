import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * useSingingStore — local state for the singing-flashcards pilot.
 *
 * Keeps the music preference and a local attempt log (one row per RECALL
 * attempt) so the learning-verification stats (24h / 7-day first-attempt
 * recall, split by song vs spoken condition) can be computed entirely
 * on-device — no analytics service (brief: local & private).
 */
export const useSingingStore = create(
  persist(
    (set, get) => ({
      musicEnabled: true,
      // [{ id, cardId, ts, correct, firstTry, condition }]
      attempts: [],

      toggleMusic: () => set((s) => ({ musicEnabled: !s.musicEnabled })),

      logAttempt: (entry) =>
        set((s) => ({
          attempts: [...s.attempts.slice(-999), { ts: Date.now(), ...entry }],
        })),

      firstSeenAt: (id) => {
        const a = get().attempts.find((x) => x.id === id);
        return a ? a.ts : null;
      },

      lastAttemptAt: (id) => {
        const list = get().attempts.filter((x) => x.id === id);
        return list.length ? list[list.length - 1].ts : null;
      },

      /**
       * First-attempt recall split by condition. `minGapMs` keeps only first
       * tries that happened at least that long after the card's FIRST exposure
       * (pass 24h/7d to approximate the brief's delayed-recall measures).
       */
      recallStats: (minGapMs = 0) => {
        const { attempts } = get();
        const firstSeen = {};
        for (const a of attempts) {
          if (!(a.id in firstSeen)) firstSeen[a.id] = a.ts;
        }
        const out = {
          song: { n: 0, correct: 0 },
          spoken: { n: 0, correct: 0 },
        };
        for (const a of attempts) {
          if (!a.firstTry) continue;
          if (a.ts - firstSeen[a.id] < minGapMs) continue;
          const bucket = out[a.condition];
          if (!bucket) continue;
          bucket.n += 1;
          if (a.correct) bucket.correct += 1;
        }
        return out;
      },
    }),
    { name: 'luxlearn_singing_v1', version: 1 }
  )
);

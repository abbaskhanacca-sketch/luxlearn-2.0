/**
 * Spaced-repetition scheduling — pure, testable logic.
 *
 * Two things this fixes vs. the old store:
 *  1. NEW-USER FLOOD: a card the learner has never seen is NOT "due". New cards
 *     enter the queue only after a lesson reviews them (which writes a progress
 *     entry). So a fresh account shows 0 due → "All caught up!", and the Review
 *     count is always honest (only encountered, actually-due cards).
 *  2. GROWING INTERVALS: each card carries a `stage` that climbs an escalating
 *     ladder on success and resets on a lapse — instead of a fixed 15min/24h.
 *
 * A `cardProgress` entry looks like:
 *   { lastReview, nextReview, rating, reviewCount, stage, mastered }
 * Older entries (pre-`stage`) are handled gracefully (missing stage → 0).
 */

// Escalating interval ladder, in HOURS: 10 min · 1 day · 3 days · 7 days · 14 days · 30 days.
export const SRS_LADDER_HOURS = [10 / 60, 24, 72, 168, 336, 720];

const LAST = SRS_LADDER_HOURS.length - 1;
const HOUR_MS = 60 * 60 * 1000;

/**
 * Next ladder stage given the previous stage and this review's rating.
 *  - 'good'  → advance one rung
 *  - 'easy'  → advance two rungs (skip ahead)
 *  - 'hard'  → reset to the bottom (card comes back in ~10 min)
 * A brand-new card (prevStage undefined) is treated as stage 0, so its first
 * `good` schedules ~1 day; the 10-min rung is reached only via a lapse.
 */
export function srsNextStage(prevStage, rating) {
  const base = Number.isInteger(prevStage) ? prevStage : 0;
  if (rating === 'hard') return 0;
  if (rating === 'easy') return Math.min(base + 2, LAST);
  return Math.min(base + 1, LAST); // 'good' / default
}

/** Absolute epoch-ms timestamp for the next review of a card at `stage`. */
export function srsNextReviewAt(stage, now) {
  const s = Math.max(0, Math.min(Number.isInteger(stage) ? stage : 0, LAST));
  return now + SRS_LADDER_HOURS[s] * HOUR_MS;
}

/**
 * Is a single card due for review *right now*?
 * Unseen (no progress) and mastered cards are NEVER due in the Review surface.
 */
export function isDue(cardProgress, now) {
  if (!cardProgress) return false;       // never encountered → not in the queue
  if (cardProgress.mastered) return false; // graduated
  return cardProgress.nextReview <= now;
}

/** The subset of `cards` that are actually due, given the progress map + clock. */
export function filterDueCards(cards, cardProgressMap, now) {
  return cards.filter((card) => isDue(cardProgressMap[card.id], now));
}

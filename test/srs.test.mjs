import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SRS_LADDER_HOURS,
  srsNextStage,
  srsNextReviewAt,
  isDue,
  filterDueCards,
} from '../src/utils/srs.js';

const HOUR = 60 * 60 * 1000;
const NOW = 1_000_000_000_000; // fixed clock so tests are deterministic

// ---- Issue #1: new-user flood ---------------------------------------------

test('a brand-new account has ZERO due cards (no flood)', () => {
  const all = Array.from({ length: 475 }, (_, i) => ({ id: i + 1 }));
  assert.equal(filterDueCards(all, {}, NOW).length, 0);
});

test('unseen cards are never due even when mixed with due ones', () => {
  const cards = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const progress = {
    1: { nextReview: NOW - HOUR, mastered: false }, // encountered + past due
    // 2: never seen
    3: { nextReview: NOW + HOUR, mastered: false }, // encountered, not yet due
  };
  const due = filterDueCards(cards, progress, NOW);
  assert.deepEqual(due.map((c) => c.id), [1]); // honest count = 1, not 3
});

test('mastered cards are excluded from review', () => {
  assert.equal(isDue({ nextReview: NOW - HOUR, mastered: true }, NOW), false);
  assert.equal(isDue({ nextReview: NOW - HOUR, mastered: false }, NOW), true);
  assert.equal(isDue(undefined, NOW), false);
});

// ---- Issue #2: intervals that grow ----------------------------------------

test('intervals GROW on successive "good" reviews (not fixed 24h)', () => {
  // First good on a new card → stage 1 (1 day), then 3 days, 7 days, ...
  let stage = srsNextStage(undefined, 'good');
  assert.equal(stage, 1);
  assert.equal((srsNextReviewAt(stage, NOW) - NOW) / HOUR, 24);

  stage = srsNextStage(stage, 'good');
  assert.equal(stage, 2);
  assert.equal((srsNextReviewAt(stage, NOW) - NOW) / HOUR, 72);

  stage = srsNextStage(stage, 'good');
  assert.equal((srsNextReviewAt(stage, NOW) - NOW) / HOUR, 168); // 7 days

  // The growth is strictly increasing across the whole ladder.
  for (let i = 1; i < SRS_LADDER_HOURS.length; i++) {
    assert.ok(SRS_LADDER_HOURS[i] > SRS_LADDER_HOURS[i - 1]);
  }
});

test('"easy" jumps two rungs; ladder caps at the top', () => {
  assert.equal(srsNextStage(0, 'easy'), 2);
  const top = SRS_LADDER_HOURS.length - 1;
  assert.equal(srsNextStage(top, 'good'), top); // cannot exceed the top
  assert.equal(srsNextStage(top, 'easy'), top);
});

test('"hard" resets to the bottom rung (~10 min), a real lapse', () => {
  assert.equal(srsNextStage(4, 'hard'), 0);
  const ms = srsNextReviewAt(srsNextStage(4, 'hard'), NOW) - NOW;
  assert.equal(ms, (10 / 60) * HOUR); // 10 minutes
});

test('legacy entries without a stage are handled (missing stage → 0 base)', () => {
  // A pre-`stage` card rated "good" should advance to stage 1, not crash.
  assert.equal(srsNextStage(undefined, 'good'), 1);
  assert.equal(srsNextReviewAt(undefined, NOW), NOW + SRS_LADDER_HOURS[0] * HOUR);
});

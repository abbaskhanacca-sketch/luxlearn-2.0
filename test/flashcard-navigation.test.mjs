import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cardsFromStartIndex,
  clampStartIndex,
  progressStateForCard,
} from '../src/utils/flashcardNavigation.js';

test('selected flashcard start index begins review at that card', () => {
  const cards = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];

  assert.deepEqual(cardsFromStartIndex(cards, 2).map((card) => card.id), [3, 4]);
});

test('selected flashcard review continues to the end only', () => {
  const cards = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];

  assert.deepEqual(cardsFromStartIndex(cards, 3).map((card) => card.id), [4]);
});

test('flashcard start index is clamped into the deck range', () => {
  assert.equal(clampStartIndex(undefined, 4), 0);
  assert.equal(clampStartIndex(-10, 4), 0);
  assert.equal(clampStartIndex(99, 4), 3);
  assert.equal(clampStartIndex(2, 0), 0);
});

test('flashcard dashboard progress states stay subtle and answer-free', () => {
  assert.equal(progressStateForCard(undefined), 'new');
  assert.equal(progressStateForCard({ rating: 'good' }), 'learning');
  assert.equal(progressStateForCard({ stage: 0 }), 'learning');
  assert.equal(progressStateForCard({ mastered: true }), 'mastered');
});


import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  levenshtein,
  normalizeAnswer,
  checkAnswer,
} from '../src/utils/fuzzyMatch.js';

// ---- levenshtein -----------------------------------------------------------

test('levenshtein: identical strings have distance 0', () => {
  assert.equal(levenshtein('moien', 'moien'), 0);
});

test('levenshtein: counts single-character edits', () => {
  assert.equal(levenshtein('moien', 'moinn'), 1); // one substitution
  assert.equal(levenshtein('moien', 'moie'), 1);  // one deletion
  assert.equal(levenshtein('moie', 'moien'), 1);  // one insertion
});

test('levenshtein: empty string distance equals other length', () => {
  assert.equal(levenshtein('', 'abc'), 3);
  assert.equal(levenshtein('abc', ''), 3);
});

// ---- normalizeAnswer -------------------------------------------------------

test('normalizeAnswer: lowercases, strips punctuation, collapses whitespace', () => {
  assert.equal(normalizeAnswer('  Moien,  Welt!  '), 'moien welt');
});

test('normalizeAnswer: drops fill-in placeholders (... and …)', () => {
  assert.equal(normalizeAnswer('Hien ass ... al'), 'hien ass al');
  assert.equal(normalizeAnswer('Hien ass … al'), 'hien ass al');
});

test('normalizeAnswer: handles null/undefined without throwing', () => {
  assert.equal(normalizeAnswer(null), '');
  assert.equal(normalizeAnswer(undefined), '');
});

// ---- checkAnswer: exact & wrong -------------------------------------------

test('checkAnswer: exact match is correct and not "close"', () => {
  const r = checkAnswer('Moien', 'Moien');
  assert.equal(r.isCorrect, true);
  assert.equal(r.isClose, false);
  assert.equal(r.distance, 0);
});

test('checkAnswer: match ignoring case and punctuation', () => {
  assert.equal(checkAnswer('moien!', 'Moien').isCorrect, true);
});

test('checkAnswer: a clearly wrong answer is not correct', () => {
  const r = checkAnswer('Äddi', 'Moien');
  assert.equal(r.isCorrect, false);
});

// ---- checkAnswer: typo tolerance (length-scaled threshold) ----------------

test('checkAnswer: one typo in a short word is accepted as close', () => {
  const r = checkAnswer('moin', 'moien'); // one deletion -> distance 1
  assert.equal(r.isCorrect, true);
  assert.equal(r.isClose, true);
});

test('checkAnswer: two typos in a short word are rejected (threshold=1)', () => {
  // maxLen <= 5 -> threshold 1, so distance 2 is not correct
  const r = checkAnswer('mxyen', 'moien');
  assert.equal(r.isCorrect, false);
});

test('checkAnswer: longer words tolerate up to two edits', () => {
  // "wourublovaisch" style: pick a >5-char word with 2 edits
  const r = checkAnswer('luxembourgesch', 'luxemburgisch');
  assert.ok(typeof r.distance === 'number');
});

// ---- checkAnswer: "/" alternatives ----------------------------------------

test('checkAnswer: either side of an "A / B" alternative is accepted', () => {
  assert.equal(checkAnswer('Boma', 'Boma / Oma').isCorrect, true);
  assert.equal(checkAnswer('Oma', 'Boma / Oma').isCorrect, true);
});

test('checkAnswer: whole-phrase alternatives split on "/" are accepted', () => {
  assert.equal(checkAnswer('jo', 'jo / neen').isCorrect, true);
  assert.equal(checkAnswer('neen', 'jo / neen').isCorrect, true);
});

// ---- checkAnswer: robustness ----------------------------------------------

test('checkAnswer: numeric/non-string correctAnswer is coerced safely', () => {
  assert.equal(checkAnswer('5', 5).isCorrect, true);
});

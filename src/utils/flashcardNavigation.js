export function clampStartIndex(startIndex, cardCount) {
  if (cardCount <= 0) return 0;

  const parsed = Number.parseInt(startIndex, 10);
  if (Number.isNaN(parsed)) return 0;

  return Math.min(Math.max(parsed, 0), cardCount - 1);
}

export function cardsFromStartIndex(cards, startIndex) {
  const safeStartIndex = clampStartIndex(startIndex, cards.length);
  return cards.slice(safeStartIndex);
}

export function progressStateForCard(progress) {
  if (progress?.mastered) return 'mastered';
  if (progress?.rating || progress?.nextReview || progress?.stage !== undefined) return 'learning';
  return 'new';
}


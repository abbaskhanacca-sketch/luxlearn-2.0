"""SM-2 spaced repetition. Ratings from the UI map to SM-2 quality scores."""
from datetime import timedelta
from .db import Vocab, now

# UI button -> SM-2 quality (0..5)
RATING_Q = {"again": 1, "hard": 3, "good": 4, "easy": 5}


def review(v: Vocab, rating: str) -> Vocab:
    q = RATING_Q.get(rating, 4)
    if q < 3:
        v.reps = 0
        v.interval = 1
        v.lapses += 1
    else:
        v.reps += 1
        if v.reps == 1:
            v.interval = 1
        elif v.reps == 2:
            v.interval = 6
        else:
            v.interval = max(1, round(v.interval * v.ease))
        v.ease = max(1.3, v.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
    v.due = now() + timedelta(days=v.interval)
    return v

"""Weak-Spots engine — the skill taxonomy + mistake ledger + exam-impact ranking.

This is the brain of the "Weak Spots" mistake-tracking feature (HANDOFF.md §6).
It is the ONLY place that knows the lifecycle + scoring rules, so the routers stay
thin and the policy lives in one auditable file.

  - load_skills()        : the FIXED ~20-skill taxonomy (app/data/skills.json)
  - record_observation() : fold one (skill, correct?) signal into the ledger,
                           applying the conservative self-healing lifecycle
  - weak_spots()         : the exam-impact-ranked summary the UI renders

DESIGN (the six locked decisions):
  1/2. Mistakes are TAGGED to a fixed, closed taxonomy — never a raw list.
  3.   Unified ledger in SQLite: Mistake (events) + SkillState (aggregate).
  4.   Ranked by exam-impact priority = exam_weight * decayed_misses * recency
       - improvement.
  6.   Conservative + self-healing: >=2 verified/deterministic misses -> 'weak';
       >=3 consecutive correct reps -> 'resolved'; old misses decay; dismissible;
       ONLY verified corrections enter from speech (the caller passes verified).
"""
from __future__ import annotations

import json
from datetime import timedelta, timezone
from functools import lru_cache
from pathlib import Path

from sqlmodel import select

from .config import DATA_DIR
from .db import Mistake, SkillState, now

# ---- lifecycle / scoring constants -----------------------------------------
PROMOTE_THRESHOLD = 2      # >= this many misses -> a 'weak' spot (recurrence-gated)
RESOLVE_STREAK = 3         # >= this many correct reps in a row -> auto-resolve
RECENCY_HALF_LIFE_DAYS = 14.0   # a miss this old counts half as much in the ranking
IMPROVEMENT_WEIGHT = 0.5   # how much each recent correct rep discounts the priority
_ACTIVE = ("watch", "weak")     # statuses that can appear in the summary

# Spaced-review ladder (hours), indexed by the NEW correct_streak after a healing
# rep: 1 correct -> review tomorrow, 2 -> in 3 days, 3+ -> resolved (next check a
# week out in case it reopens). A miss makes the spot due IMMEDIATELY — the
# "immediate second attempt" happens inside the session, and the spot is ready
# for the next Fix-My-Mistakes session / next-session warm-up right away.
REVIEW_LADDER_HOURS = {1: 24, 2: 72, 3: 168}


# ---- taxonomy ---------------------------------------------------------------

@lru_cache(maxsize=1)
def load_skills() -> list[dict]:
    """The fixed taxonomy (skills array only). Empty list if the file is absent."""
    p = Path(DATA_DIR) / "skills.json"
    if not p.exists():
        return []
    try:
        return json.loads(p.read_text(encoding="utf-8")).get("skills", [])
    except Exception:
        return []


@lru_cache(maxsize=1)
def skills_by_id() -> dict[str, dict]:
    return {s["id"]: s for s in load_skills()}


def valid_skill_ids() -> frozenset[str]:
    return frozenset(skills_by_id().keys())


@lru_cache(maxsize=1)
def picture_key_to_skill() -> dict[str, str]:
    """Map each pictures.json expected_point key onto its picture skill id, e.g.
    {'people': 'picture-people', 'setting': 'picture-place', ...}."""
    out: dict[str, str] = {}
    for s in load_skills():
        for k in s.get("coverage_keys", []) or []:
            out[k] = s["id"]
    return out


def taxonomy_prompt_lines() -> str:
    """Compact `id — label: summary` lines for the LLM error-tagger prompt."""
    return "\n".join(
        f"- {s['id']} — {s['label']}: {s.get('summary', '')}" for s in load_skills()
    )


# ---- the ledger -------------------------------------------------------------

def _get_state(s, skill_id: str) -> SkillState:
    st = s.get(SkillState, skill_id)
    if st is None:
        st = SkillState(skill_id=skill_id)
        s.add(st)
    return st


def record_observation(s, *, skill_id: str, correct: bool, source: str = "conversation",
                       wrong: str = "", correct_form: str = "", note: str = "",
                       verified: bool = False, session_id: int | None = None) -> None:
    """Fold ONE signal about `skill_id` into the ledger (caller commits).

    `correct=True` is a healing rep (no event row); `correct=False` appends a
    Mistake event and may promote the skill. Unknown skill ids are ignored so a
    stray tag can never corrupt the closed taxonomy. A correct rep for a skill
    that was never a problem is a no-op (we don't clutter the ledger with empty
    0-mistake rows — there is nothing to heal)."""
    if skill_id not in valid_skill_ids():
        return
    existing = s.get(SkillState, skill_id)
    if correct and existing is None:
        return
    st = existing or _get_state(s, skill_id)

    if correct:
        st.correct_streak += 1
        st.total_correct += 1
        # Auto-resolve once the learner has shown a clean streak.
        if st.status in _ACTIVE and st.correct_streak >= RESOLVE_STREAK:
            st.status = "resolved"
        # Climb the spaced-review ladder: each clean rep pushes the next
        # scheduled review further out.
        hours = REVIEW_LADDER_HOURS.get(min(st.correct_streak, RESOLVE_STREAK),
                                        REVIEW_LADDER_HOURS[RESOLVE_STREAK])
        st.next_review_at = now() + timedelta(hours=hours)
    else:
        st.mistake_count += 1
        st.correct_streak = 0
        st.last_mistake_at = now()
        # A miss pulls the spot back to due-now (immediate retry / next warm-up).
        st.next_review_at = now()
        s.add(Mistake(skill_id=skill_id, source=source, wrong=wrong,
                      correct=correct_form, note=note, verified=verified,
                      session_id=session_id))
        if st.status == "resolved":
            st.status = "watch"          # a healed spot reopened — history preserved
            st.reopen_count += 1
        if st.status == "dismissed":
            # Respect the dismissal until it clearly recurs past the gate again.
            if st.mistake_count - st.mistakes_at_dismiss >= PROMOTE_THRESHOLD:
                st.status = "weak"
        elif st.mistake_count >= PROMOTE_THRESHOLD:
            st.status = "weak"

    st.updated_at = now()


def record_picture_coverage(s, coverage: dict, *, source: str = "picture",
                            session_id: int | None = None) -> None:
    """Fold a whole picture coverage map ({key: covered_bool}) into the ledger,
    deterministically (the signal is exact). A covered bucket is a healing rep;
    a missed bucket is a mistake on the mapped picture skill. Recorded ONCE per
    session (call from /end) to avoid double-counting cumulative coverage."""
    mapping = picture_key_to_skill()
    # Several keys can map to the same skill (setting + place_prepositions ->
    # picture-place); a skill counts as covered only if EVERY one of its keys is.
    by_skill: dict[str, list[bool]] = {}
    for key, covered in (coverage or {}).items():
        sid = mapping.get(key)
        if sid:
            by_skill.setdefault(sid, []).append(bool(covered))
    for sid, flags in by_skill.items():
        record_observation(s, skill_id=sid, correct=all(flags), source=source,
                            note="picture description coverage", verified=True,
                            session_id=session_id)


# ---- scoring + summary ------------------------------------------------------

def _priority(st: SkillState, skill: dict) -> float:
    """Exam-impact priority (decision 4): exam_weight * decayed_misses * recency
    - improvement. Resolved/dismissed score 0 so they never surface."""
    if st.status not in _ACTIVE:
        return 0.0
    weight = skill.get("exam_weight", 1)
    days = 999.0
    if st.last_mistake_at is not None:
        # SQLite hands datetimes back tz-naive; coerce to UTC before subtracting.
        last = st.last_mistake_at
        if last.tzinfo is None:
            last = last.replace(tzinfo=timezone.utc)
        days = max(0.0, (now() - last).total_seconds() / 86400.0)
    recency = 0.5 ** (days / RECENCY_HALF_LIFE_DAYS)
    base = st.mistake_count * weight * recency
    return max(0.0, base - IMPROVEMENT_WEIGHT * st.correct_streak)


def _examples(s, skill_id: str, limit: int = 3) -> list[dict]:
    rows = s.exec(
        select(Mistake).where(Mistake.skill_id == skill_id)
        .order_by(Mistake.created_at.desc()).limit(limit)
    ).all()
    return [{"wrong": r.wrong, "correct": r.correct, "note": r.note,
             "source": r.source} for r in rows if (r.wrong or r.correct or r.note)]


def weak_spots(s, *, limit: int = 12, with_examples: bool = True) -> list[dict]:
    """The exam-impact-ranked weak spots (active statuses only), each enriched
    with its taxonomy metadata + a few recent example mistakes for the screen."""
    by_id = skills_by_id()
    states = s.exec(select(SkillState).where(SkillState.status.in_(_ACTIVE))).all()
    scored = []
    for st in states:
        skill = by_id.get(st.skill_id)
        if not skill:
            continue            # a state for a since-removed taxonomy id — skip
        pr = _priority(st, skill)
        if pr <= 0:
            continue
        scored.append((pr, st, skill))
    scored.sort(key=lambda t: t[0], reverse=True)

    out = []
    for pr, st, skill in scored[:limit]:
        item = {
            "skill_id": st.skill_id,
            "label": skill["label"],
            "category": skill["category"],
            "summary": skill.get("summary", ""),
            "exam_weight": skill.get("exam_weight", 1),
            "status": st.status,
            "priority": round(pr, 3),
            "mistake_count": st.mistake_count,
            "correct_streak": st.correct_streak,
            "improving": st.correct_streak >= 1,
            "due": _is_due(st),
            "teaches": skill.get("teaches", {}),
            "last_mistake_at": st.last_mistake_at.isoformat() if st.last_mistake_at else None,
            "next_review_at": st.next_review_at.isoformat() if st.next_review_at else None,
        }
        if with_examples:
            item["examples"] = _examples(s, st.skill_id)
        out.append(item)
    return out


def _is_due(st: SkillState) -> bool:
    """A spot with no schedule yet is due now; otherwise due when the clock passed."""
    if st.next_review_at is None:
        return True
    nra = st.next_review_at
    if nra.tzinfo is None:
        nra = nra.replace(tzinfo=timezone.utc)
    return nra <= now()


def due_weak_spots(s, *, limit: int = 10) -> list[dict]:
    """Active weak spots whose scheduled review time has arrived, ranked by the
    same exam-impact priority as the summary. This is the Fix-My-Mistakes queue."""
    return [it for it in weak_spots(s, limit=50, with_examples=True) if it["due"]][:limit]


def due_count(s) -> int:
    return len(due_weak_spots(s, limit=50))


def session_recap(s, session_id: int) -> dict:
    """The actionable end-of-session recap (brief: 1-3 important mistakes, each
    with its correction + whether it is RECURRING, plus what will return and a
    Fix-My-Mistakes hand-off count). Shared by converse /end and exam /end."""
    rows = s.exec(select(Mistake).where(Mistake.session_id == session_id)
                  .order_by(Mistake.created_at.desc())).all()
    by_id = skills_by_id()
    seen: set[str] = set()
    mistakes = []
    for r in rows:
        if r.skill_id in seen:
            continue
        seen.add(r.skill_id)
        st = s.get(SkillState, r.skill_id)
        sk = by_id.get(r.skill_id, {})
        mistakes.append({
            "skill_id": r.skill_id,
            "label": sk.get("label", r.skill_id),
            "wrong": r.wrong, "correct": r.correct, "note": r.note,
            "recurring": bool(st and st.mistake_count > 1),
        })
        if len(mistakes) >= 3:
            break
    return {
        "mistakes": mistakes,
        "will_return": [m["label"] for m in mistakes],
        "fix_due_count": due_count(s),
    }


def dismiss(s, skill_id: str) -> bool:
    """Hide a weak spot (decision 6: dismissible). It returns only if it clearly
    recurs past the gate again. Returns False for an unknown/never-seen skill."""
    if skill_id not in valid_skill_ids():
        return False
    st = s.get(SkillState, skill_id)
    if st is None:
        return False
    st.status = "dismissed"
    st.dismissed_at = now()
    st.mistakes_at_dismiss = st.mistake_count
    st.updated_at = now()
    return True

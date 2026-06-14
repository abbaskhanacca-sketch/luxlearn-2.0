"""Functional verification loop for the Fix-My-Mistakes engine (feature brief):

  create a known mistake -> ONE correctly classified record -> appears in
  Fix My Mistakes when due -> wrong answer keeps it active -> three scheduled
  correct reviews resolve it -> a recurrence REOPENS the same history.

Run with the backend venv (system python lacks sqlmodel):
  poc/.venv/bin/python test/test_fix_mistakes.py
Uses a throw-away SQLite DB via LUXTUTOR_DB — never touches app/luxtutor.db.
"""
import os
import sys
import tempfile
from datetime import timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

# A scratch DB, set BEFORE the app modules bind their engine.
_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["LUXTUTOR_DB"] = _tmp.name

import app.backend.db as db                      # noqa: E402
from app.backend.db import SkillState, Mistake, now  # noqa: E402
from app.backend import skills                  # noqa: E402
from app.backend.routers import fix             # noqa: E402
from sqlmodel import select                     # noqa: E402

db.init_db()

_fails = 0


def check(name, cond):
    global _fails
    print(("ok   " if cond else "FAIL ") + name)
    if not cond:
        _fails += 1


def rewind_review(s, skill_id, hours=1):
    """Pretend the scheduled review time has arrived."""
    st = s.get(SkillState, skill_id)
    st.next_review_at = now() - timedelta(hours=hours)
    s.add(st)
    s.commit()


SKILL = "verb-conjugation"

# --- 1. Detect + Record ------------------------------------------------------
with db.get_session() as s:
    skills.record_observation(s, skill_id=SKILL, correct=False, source="lesson",
                              wrong="ech goen", correct_form="ech ginn",
                              note="verb 'goen' conjugation", verified=True)
    s.commit()
    st = s.get(SkillState, SKILL)
    events = s.exec(select(Mistake).where(Mistake.skill_id == SKILL)).all()
    check("one mistake -> one SkillState row (no duplicates)", st is not None)
    check("one mistake -> exactly one event", len(events) == 1)
    check("new mistake is due immediately", skills._is_due(st))
    check("status starts at 'watch' (conservative)", st.status == "watch")

    # The same mistake again strengthens priority, no duplicate state rows.
    skills.record_observation(s, skill_id=SKILL, correct=False, source="conversation",
                              wrong="ech goen", correct_form="ech ginn", verified=True)
    s.commit()
    st = s.get(SkillState, SKILL)
    check("repeat strengthens (count=2) instead of duplicating", st.mistake_count == 2)
    check("recurrence-gated promotion to 'weak'", st.status == "weak")

# unknown ids can never corrupt the closed taxonomy
with db.get_session() as s:
    skills.record_observation(s, skill_id="not-a-skill", correct=False, verified=True)
    s.commit()
    check("unknown skill id ignored", s.get(SkillState, "not-a-skill") is None)

# --- 2. Appears in Fix My Mistakes when due ----------------------------------
out = fix.start(fix.StartReq())
check("due mistake appears in a fix session", out["session_id"] is not None
      and any(i["skill_id"] == SKILL for i in out["items"]))
item = next(i for i in out["items"] if i["skill_id"] == SKILL)
check("item explains WHY it is being reviewed", "Missed" in item["why"])
check("client item never leaks the answer", "expected" not in item and "_pool" not in item)
check("item demands active recall (recall_correction)", item["kind"] == "recall_correction")
sid = out["session_id"]

# --- 3. Wrong answer keeps it active + offers the easier step -----------------
r = fix.attempt(fix.AttemptReq(session_id=sid, item_id=item["item_id"],
                               answer="ech goen", attempt=1))
check("wrong answer graded wrong", r["correct"] is False)
check("correction line follows 'You said X, say Y'", "ech ginn" in (r["explain"] or ""))
check("wrong first attempt recorded in the ledger", r["recorded"])
check("easier multiple-choice step offered after a miss",
      isinstance(r.get("choices"), list) and "ech ginn" in r["choices"])
with db.get_session() as s:
    st = s.get(SkillState, SKILL)
    check("still active after wrong answer", st.status in ("watch", "weak"))
    check("miss count grew to 3", st.mistake_count == 3)

# Retry (attempt 2) — practice only, never double-recorded.
r2 = fix.attempt(fix.AttemptReq(session_id=sid, item_id=item["item_id"],
                                answer="ech ginn", attempt=2))
check("retry graded correct", r2["correct"] is True)
check("retry NOT recorded (first attempt only)", not r2["recorded"])
with db.get_session() as s:
    check("retry did not change the ledger",
          s.get(SkillState, SKILL).mistake_count == 3)

# A choice-assisted answer is never a healing rep.
r3 = fix.attempt(fix.AttemptReq(session_id=sid, item_id=item["item_id"],
                                answer="ech ginn", attempt=3, via_choice=True))
check("choice-assisted answer not recorded", not r3["recorded"])

recap = fix.end(fix.EndReq(session_id=sid))
check("recap: solved with help after the explain step",
      any(e["skill_id"] == SKILL for e in recap["with_help"]))

# --- 4. Three scheduled correct reviews resolve it ----------------------------
for round_no in (1, 2, 3):
    with db.get_session() as s:
        rewind_review(s, SKILL)
    out = fix.start(fix.StartReq())
    it = next((i for i in out["items"] if i["skill_id"] == SKILL), None)
    check(f"round {round_no}: due again at the scheduled time", it is not None)
    r = fix.attempt(fix.AttemptReq(session_id=out["session_id"],
                                   item_id=it["item_id"], answer="ech ginn", attempt=1))
    check(f"round {round_no}: correct + recorded", r["correct"] and r["recorded"])
    with db.get_session() as s:
        st = s.get(SkillState, SKILL)
        if round_no < 3:
            check(f"round {round_no}: interval grew (streak {st.correct_streak})",
                  st.correct_streak == round_no and not skills._is_due(st))

with db.get_session() as s:
    st = s.get(SkillState, SKILL)
    check("three consecutive correct reviews resolve the weak spot",
          st.status == "resolved" and st.correct_streak == 3)
    check("resolved spots leave the due queue",
          all(i["skill_id"] != SKILL for i in skills.due_weak_spots(s)))

# --- 5. Recurrence reopens the SAME history -----------------------------------
with db.get_session() as s:
    skills.record_observation(s, skill_id=SKILL, correct=False, source="exam",
                              wrong="ech goen", correct_form="ech ginn", verified=True)
    s.commit()
    st = s.get(SkillState, SKILL)
    events = s.exec(select(Mistake).where(Mistake.skill_id == SKILL)).all()
    # With 4 historical misses the reopened spot goes straight back to 'weak'
    # (recurrence-gated promotion) — the point is it is ACTIVE again.
    check("recurrence reopens (resolved -> active)", st.status in ("watch", "weak"))
    check("reopen counted", st.reopen_count == 1)
    check("history preserved across reopen (4 events, count 4)",
          st.mistake_count == 4 and len(events) == 4)
    check("reopened spot is due again", skills._is_due(st))

# --- 6. Recap + due count ------------------------------------------------------
with db.get_session() as s:
    rec = skills.session_recap(s, session_id=None)
    check("session recap has the fixed shape",
          set(rec.keys()) == {"mistakes", "will_return", "fix_due_count"})
    check("due count >= 1 (the reopened spot)", skills.due_count(s) >= 1)

# --- 7. Deterministic grader rules ---------------------------------------------
check("lenient match: exact", fix.answer_matches("ech ginn", "Ech ginn."))
# Gender corrections: when wrong vs correct differ ONLY by the article, the
# article is the test — "den Wieder" must NOT pass for "d'Wieder".
ok, _ = fix.grade_item({"kind": "recall_correction", "expected": "d'Wieder",
                        "context_lb": "de Wieder"}, "den Wieder")
check("gender slip: wrong article rejected", ok is False)
ok, _ = fix.grade_item({"kind": "recall_correction", "expected": "d'Wieder",
                        "context_lb": "de Wieder"}, "d'Wieder")
check("gender slip: right article accepted", ok is True)
ok, _ = fix.grade_item({"kind": "recall_correction", "expected": "d'Wieder",
                        "context_lb": "de Wieder"}, "Wieder")
check("gender slip: bare noun (no article) rejected", ok is False)
check("lenient match: contained in longer answer",
      fix.answer_matches("ech ginn", "moies ech ginn an d'Schoul"))
check("lenient match: article-stripped", fix.answer_matches("den Auto", "Auto"))
check("lenient match rejects the wrong form", not fix.answer_matches("ech ginn", "ech goen"))

ok, _ = fix.grade_item({"kind": "register_prompt"}, "Wéi geet et Iech?")
check("register: formal Iech passes", ok is True)
ok, _ = fix.grade_item({"kind": "register_prompt"}, "Wéi geet et dech?")
check("register: informal dech fails", ok is False)
ok, _ = fix.grade_item({"kind": "connector_prompt", "target": "well"},
                       "Ech wunnen zu Esch well et schéin ass")
check("connector: 'well' + full sentence passes", ok is True)
ok, _ = fix.grade_item({"kind": "structure_prompt", "min_words": 8},
                       "Ech spille gären Tennis well et gesond ass an et mecht Spaass")
check("structure: answer+reason passes", ok is True)
ok, note = fix.grade_item({"kind": "structure_prompt", "min_words": 8}, "Jo")
check("structure: bare 'Jo' fails with guidance", ok is False and "reason" in note.lower() or "short" in note.lower())
ok, _ = fix.grade_item({"kind": "no_intrusion", "context_lb": "Fahrrad"}, "Vëlo")
check("intrusion: Luxembourgish replacement passes", ok is True)
ok, _ = fix.grade_item({"kind": "no_intrusion", "context_lb": "Fahrrad"}, "Fahrrad")
check("intrusion: same German word fails", ok is False)

# The item context must never leak the answer pre-recall (notes often quote it).
with db.get_session() as s:
    leaky_spot = {
        "skill_id": "noun-gender", "label": "Noun gender & articles",
        "category": "grammar", "exam_weight": 5, "mistake_count": 1,
        "examples": [{"wrong": "de Wieder", "correct": "d'Wieder",
                      "note": "Use 'd'Wieder' for the weather.", "source": "conversation"}],
    }
    import random as _r
    leak_items = fix.build_items(s, [leaky_spot], _r.Random(1))
    check("answer never leaks via the note pre-recall",
          leak_items and "d'wieder" not in (leak_items[0].get("context_en", "").lower()))

# Unverifiable picture grading must return None (never recorded, never taught).
ok, note = fix.grade_item({"kind": "picture_prompt", "skill_id": "picture-people",
                           "_expected_points": []},
                          "Ech gesinn eng Fra an e Mann op der Strooss haut")
check("picture with nothing checkable -> ungraded None", ok is None)

print()
if _fails:
    print(f"{_fails} FAILED")
    sys.exit(1)
print("all passed")

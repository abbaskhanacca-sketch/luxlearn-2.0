"""Weak-Spots API — the skill taxonomy, the deterministic observe endpoint, and
the exam-impact-ranked summary the Home card + screen render.

  GET  /api/skills                       -> the FIXED taxonomy (for the UI/legend)
  POST /api/skills/observe               -> batch deterministic observations
                                            (lessons + picture coverage know their
                                            own skill — see HANDOFF.md §6 dec. 3)
  GET  /api/weak-spots                    -> ranked summary { count, items[] }
  POST /api/weak-spots/{skill_id}/dismiss-> hide one weak spot (dec. 6)

Spoken/exam errors are tagged + recorded inside converse.py / exam.py (LLM onto
the closed list, verified-only); this router carries the DETERMINISTIC stream
(lessons + picture coverage) and the read/dismiss surface.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import skills
from ..db import get_session

router = APIRouter(prefix="/api", tags=["weak-spots"])


class Observation(BaseModel):
    skill_id: str
    correct: bool = False            # True = a healing rep; False = a miss
    source: str = "lesson"           # lesson | conversation | exam | picture
    wrong: str = ""
    correct_form: str = ""
    note: str = ""
    verified: bool = True            # deterministic sources are verified by construction
    session_id: int | None = None


class ObserveReq(BaseModel):
    observations: list[Observation] = []


@router.get("/skills")
def get_skills():
    """The fixed Weak-Spots taxonomy (skills array). The UI uses it for labels,
    the remediation `teaches` pointer, and the category legend."""
    return skills.load_skills()


@router.post("/skills/observe")
def observe(req: ObserveReq):
    """Record a batch of DETERMINISTIC observations. Lessons post their per-skill
    correct/miss tallies here at completion (the exercise knows its own skill), so
    no LLM tagging is needed. Unknown skill ids are silently ignored (the closed
    taxonomy can never be corrupted by a stray tag)."""
    recorded = 0
    with get_session() as s:
        for o in req.observations:
            if o.skill_id not in skills.valid_skill_ids():
                continue
            skills.record_observation(
                s, skill_id=o.skill_id, correct=o.correct, source=o.source,
                wrong=o.wrong, correct_form=o.correct_form, note=o.note,
                verified=o.verified, session_id=o.session_id)
            recorded += 1
        s.commit()
    return {"ok": True, "recorded": recorded}


@router.get("/weak-spots")
def get_weak_spots(limit: int = 12):
    """The exam-impact-ranked weak spots (active only), each with taxonomy
    metadata + recent examples. `count` is the number of items returned."""
    with get_session() as s:
        items = skills.weak_spots(s, limit=limit)
        return {"count": len(items), "items": items}


@router.post("/weak-spots/{skill_id}/dismiss")
def dismiss_weak_spot(skill_id: str):
    with get_session() as s:
        ok = skills.dismiss(s, skill_id)
        s.commit()
        if not ok:
            raise HTTPException(404, "no such weak spot")
        return {"ok": True}

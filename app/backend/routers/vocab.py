"""Vocabulary spaced-repetition (SM-2) review."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlmodel import select, func

from ..db import get_session, Vocab, now
from ..srs import review as srs_review

router = APIRouter(prefix="/api/vocab", tags=["vocab"])


class ReviewReq(BaseModel):
    id: int
    rating: str  # again | hard | good | easy


class AddReq(BaseModel):
    lb: str
    en: str = ""
    theme: str = ""
    example: str = ""


@router.get("/due")
def due(limit: int = 20):
    with get_session() as s:
        cards = s.exec(select(Vocab).where(Vocab.due <= now())
                       .order_by(Vocab.due).limit(limit)).all()
        return [{"id": c.id, "lb": c.lb, "en": c.en, "example": c.example,
                 "theme": c.theme} for c in cards]


@router.post("/review")
def do_review(req: ReviewReq):
    with get_session() as s:
        v = s.get(Vocab, req.id)
        if not v:
            raise HTTPException(404, "card not found")
        srs_review(v, req.rating)
        s.add(v)
        s.commit()
        return {"id": v.id, "interval": v.interval, "reps": v.reps, "due": v.due.isoformat()}


@router.post("/add")
def add(req: AddReq):
    with get_session() as s:
        if s.exec(select(Vocab).where(Vocab.lb == req.lb.strip())).first():
            return {"added": False, "reason": "already exists"}
        v = Vocab(lb=req.lb.strip(), en=req.en, theme=req.theme,
                  example=req.example, source="manual")
        s.add(v)
        s.commit()
        return {"added": True, "id": v.id}


@router.get("/stats")
def stats():
    with get_session() as s:
        total = s.exec(select(func.count(Vocab.id))).one()
        due_n = s.exec(select(func.count(Vocab.id)).where(Vocab.due <= now())).one()
        mastered = s.exec(select(func.count(Vocab.id)).where(Vocab.interval >= 21)).one()
        return {"total": total, "due": due_n, "mastered": mastered}

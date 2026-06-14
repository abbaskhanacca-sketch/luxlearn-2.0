"""Progress dashboard + settings + the shared theme/question-bank layer."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlmodel import select, func

from .. import content
from ..db import get_session, Profile, SessionLog, ErrorItem, Vocab, now
from ..config import TARGET_SPEAKING, TARGET_LISTENING

router = APIRouter(prefix="/api", tags=["progress"])


class Settings(BaseModel):
    correction_mode: str | None = None
    lb_ratio: float | None = None
    speaking_level: str | None = None
    listening_level: str | None = None


@router.get("/progress")
def progress():
    with get_session() as s:
        prof = s.get(Profile, 1)
        conv = s.exec(select(func.count(SessionLog.id)).where(SessionLog.kind == "converse")).one()
        lis = s.exec(select(func.count(SessionLog.id)).where(SessionLog.kind == "listening")).one()
        v_total = s.exec(select(func.count(Vocab.id))).one()
        v_due = s.exec(select(func.count(Vocab.id)).where(Vocab.due <= now())).one()
        v_mastered = s.exec(select(func.count(Vocab.id)).where(Vocab.interval >= 21)).one()
        errors = s.exec(select(ErrorItem).order_by(ErrorItem.count.desc()).limit(6)).all()
        return {
            "speaking": {"level": prof.speaking_level, "target": TARGET_SPEAKING},
            "listening": {"level": prof.listening_level, "target": TARGET_LISTENING},
            "lb_ratio": prof.lb_ratio,
            "correction_mode": prof.correction_mode,
            "sessions": {"converse": conv, "listening": lis},
            "vocab": {"total": v_total, "due": v_due, "mastered": v_mastered},
            "top_errors": [{"category": e.category, "wrong": e.wrong, "correct": e.correct,
                            "note": e.note, "count": e.count} for e in errors],
        }


@router.post("/settings")
def settings(req: Settings):
    with get_session() as s:
        prof = s.get(Profile, 1)
        if req.correction_mode in ("immersion", "gentle", "strict"):
            prof.correction_mode = req.correction_mode
        if req.lb_ratio is not None:
            prof.lb_ratio = max(0.0, min(1.0, req.lb_ratio))
        if req.speaking_level in ("A1", "A2", "B1"):
            prof.speaking_level = req.speaking_level
        if req.listening_level in ("A1", "A2", "B1"):
            prof.listening_level = req.listening_level
        s.add(prof)
        s.commit()
        return {"ok": True}


@router.get("/themes")
def themes():
    """The 15 official Module-4 Sproochentest topics (reconciled).

    Returns the full theme objects, incl. the curated `questions[]` bank and any
    `needs_review`/`note` flags, so the picture/persona/examiner features can
    ground on a single trusted source. Existing callers only read
    id/title_en/title_lb, which stay intact."""
    return content.load_themes()


@router.get("/pictures")
def pictures(topic: str | None = None):
    """The picture-description catalog: real CC photos, ~5 per topic, each with
    id, topic, file (/pictures/<topic>/<id>.jpg), title_en, scene_tags,
    expected_points (fixed 7-key coverage set) and credit (author/license/source).
    Optional ?topic=<theme id> filters to one topic's photos."""
    pics = content.list_pictures()
    return [p for p in pics if p.get("topic") == topic] if topic else pics


@router.get("/themes/{theme_id}/questions")
def theme_questions(theme_id: str):
    """Hand-verified examiner questions for one theme: `{lb, en, follow_ups[]}`.

    `needs_review` / `note` are surfaced so a caller can warn that a thin or
    reconstructed topic is not yet exam-trustworthy."""
    themes = {t["id"]: t for t in content.load_themes()}
    t = themes.get(theme_id)
    if t is None:
        raise HTTPException(404, "theme not found")
    return {
        "id": t["id"],
        "title_en": t["title_en"],
        "title_lb": t.get("title_lb", ""),
        "needs_review": bool(t.get("needs_review", False)),
        "note": t.get("note", ""),
        "questions": content.theme_questions(theme_id),
    }

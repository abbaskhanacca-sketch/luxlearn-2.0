"""B1 listening-comprehension drills — mirrors exam Part 'compréhension de l'oral'."""
from fastapi import APIRouter
from pydantic import BaseModel
from sqlmodel import select

from ..db import get_session, Profile, SessionLog
from ..brain import get_brain
from .. import content

router = APIRouter(prefix="/api/listening", tags=["listening"])

_LEVELS = ["A1", "A2", "B1"]


class NewReq(BaseModel):
    theme_id: str | None = None
    level: str | None = None
    genre: str | None = None


class ResultReq(BaseModel):
    correct: int
    total: int
    level: str


@router.post("/new")
def new(req: NewReq):
    themes = {t["id"]: t for t in content.load_themes()}
    theme = themes.get(req.theme_id) if req.theme_id else content.pick_theme()
    genre = req.genre or content.pick_genre()
    with get_session() as s:
        prof = s.get(Profile, 1)
        level = req.level or prof.listening_level
    ex = get_brain().listening_exercise(genre=genre, level=level, theme=theme["title_en"])
    ex["level"] = level
    ex["theme"] = theme["title_en"]
    return ex


@router.post("/result")
def result(req: ResultReq):
    """Log a finished drill and nudge the listening-level estimate."""
    with get_session() as s:
        log = SessionLog(kind="listening", theme="", turns=req.total,
                         summary=f"{req.correct}/{req.total} at {req.level}")
        s.add(log)
        prof = s.get(Profile, 1)
        acc = (req.correct / req.total) if req.total else 0
        cur = prof.listening_level
        # simple adaptation: strong score promotes, weak score holds/demotes
        if acc >= 0.8 and req.level == cur and cur != "B1":
            prof.listening_level = _LEVELS[min(_LEVELS.index(cur) + 1, len(_LEVELS) - 1)]
        elif acc < 0.4 and cur != "A1":
            prof.listening_level = _LEVELS[max(_LEVELS.index(cur) - 1, 0)]
        s.add(prof)
        s.commit()
        return {"accuracy": round(acc, 2), "listening_level": prof.listening_level}

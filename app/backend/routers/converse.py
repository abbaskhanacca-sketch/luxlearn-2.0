"""Exam-mirrored conversation practice.

Reply and correction are DECOUPLED:
  POST /start    -> open a session (mode + theme), get the tutor's first line
  POST /turn     -> fast spoken reply (the user waits on this); never loses the message
  POST /feedback -> gentle, verified correction for the user's last message (async)
  POST /end      -> session debrief
A busy model returns HTTP 503 (frontend keeps the message and offers retry), never a 500.
"""
import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlmodel import select

from ..db import get_session, Profile, SessionLog, Turn, ErrorItem, Vocab
from ..brain import get_brain, BrainBusy, BrainError, PERSONAS
from .. import content, grounding, skills

router = APIRouter(prefix="/api/converse", tags=["converse"])

REGISTER_BY_MODE = {"interview": "formal", "picture": "formal",
                    "roleplay": "context", "free": "informal"}


def _norm_persona(mode: str, persona: str | None) -> str | None:
    """Personas are a roleplay sub-flavor. Outside roleplay, or for an unknown
    id, fall back to plain roleplay (null persona)."""
    if mode == "roleplay" and persona in PERSONAS:
        return persona
    return None


def _register(mode: str, persona: str | None = None) -> str:
    """A roleplay persona's register OVERRIDES the mode default register."""
    if persona in PERSONAS:
        return PERSONAS[persona]["register"]
    return REGISTER_BY_MODE.get(mode, "informal")


def _busy(e: Exception):
    raise HTTPException(503, "The tutor is busy right now — your message is saved, tap retry.")


def _record_weak_spots(s, session_id: int, user_text: str, fb: dict) -> None:
    """Fold one feedback turn into the Weak-Spots ledger (caller commits).

    Two signals, both verified-only (HANDOFF.md §6 dec. 6):
      - DETERMINISTIC: a German/French intrusion in the learner's own words is a
        `language-intrusion` miss (grounding blocklist — no model needed).
      - LLM-TAGGED: each already-verified correction is mapped onto the closed
        taxonomy (brain.tag_errors), recorded only when fb is `verified`.
    De-duplicated to at most one miss per skill for this turn."""
    miss: dict[str, dict] = {}

    intr = grounding.intrusions_in(user_text)
    if intr:
        miss["language-intrusion"] = {
            "wrong": ", ".join(dict.fromkeys(intr))[:200],
            "note": "Used a German/French word — say it in Luxembourgish."}

    errors = fb.get("errors", []) or []
    if fb.get("verified") and errors:
        try:
            tags = get_brain().tag_errors(
                errors=errors, taxonomy_lines=skills.taxonomy_prompt_lines(),
                valid_ids=skills.valid_skill_ids())
        except (BrainBusy, BrainError):
            tags = [None] * len(errors)
        for e, tag in zip(errors, tags):
            if tag and tag not in miss:
                miss[tag] = {"wrong": e.get("wrong", ""),
                             "correct_form": e.get("correct", ""),
                             "note": e.get("note", "")}

    for skill_id, ex in miss.items():
        skills.record_observation(
            s, skill_id=skill_id, correct=False, source="conversation",
            verified=True, session_id=session_id,
            wrong=ex.get("wrong", ""), correct_form=ex.get("correct_form", ""),
            note=ex.get("note", ""))


def _session_focus(s, limit: int = 2) -> list[dict]:
    """The 1-2 DUE weak spots the tutor should weave into this conversation
    (decision 5: conversation adaptation). Practice modes only — the mock exam
    never adapts. Each: {skill_id, label, wrong, correct}."""
    out = []
    for spot in skills.due_weak_spots(s, limit=limit):
        ex = next((e for e in (spot.get("examples") or [])
                   if e.get("wrong") or e.get("correct")), {})
        out.append({"skill_id": spot["skill_id"], "label": spot["label"],
                    "wrong": ex.get("wrong", ""), "correct": ex.get("correct", "")})
    return out


def _stored_focus(log: SessionLog) -> list[dict]:
    """The focus list chosen at /start (kept on the session so every turn uses
    the same hints). Stored in the spare exam_state JSON column."""
    try:
        return (json.loads(log.exam_state or "{}") or {}).get("focus", [])
    except Exception:
        return []


def _picture_transcript(s, session_id: int, current_text: str) -> str:
    """The learner's whole description so far (all their turns + the current message),
    so picture coverage reflects the full description, not just the last line."""
    rows = s.exec(select(Turn).where(Turn.session_id == session_id).order_by(Turn.id)).all()
    parts = [r.user_text for r in rows if (r.user_text or "").strip()]
    if (current_text or "").strip():
        parts.append(current_text.strip())
    return "\n".join(parts)


class StartReq(BaseModel):
    mode: str = "interview"          # interview | picture | roleplay | free
    theme_id: str | None = None
    persona: str | None = None       # roleplay sub-flavor: examiner | neighbor | receptionist
    picture_id: str | None = None    # picture mode: scene id (bus_stop | cafe_terrace | ...)


class TurnReq(BaseModel):
    session_id: int
    text: str


class FeedbackReq(BaseModel):
    session_id: int
    user_text: str
    last_tutor: str = ""


@router.post("/start")
def start(req: StartReq):
    themes = {t["id"]: t for t in content.load_themes()}
    theme = themes.get(req.theme_id) if req.theme_id else content.pick_theme()
    if theme is None:
        theme = content.pick_theme()
    mode = req.mode if req.mode in REGISTER_BY_MODE else "interview"
    persona = _norm_persona(mode, req.persona)
    # Picture mode: load the concrete scene so the brain's picture persona has an anchor.
    picture = content.get_picture(req.picture_id) if mode == "picture" else None
    picture_id = picture["id"] if picture else None
    opening_theme = picture["title_en"] if picture else theme["title_en"]
    with get_session() as s:
        prof = s.get(Profile, 1)
        # Conversation adaptation: weave 1-2 DUE weak spots into practice
        # conversations as natural recall opportunities (never in the exam,
        # which lives in routers/exam.py and stays strictly realistic).
        focus = _session_focus(s)
        try:
            opening = get_brain().opening(mode=mode, theme=opening_theme,
                                          level=prof.speaking_level,
                                          register=_register(mode, persona), persona=persona,
                                          picture=picture, focus=focus)
        except BrainBusy as e:
            _busy(e)
        except BrainError as e:
            raise HTTPException(500, str(e))
        log = SessionLog(kind="converse", mode=mode, theme=theme["title_en"], persona=persona,
                         picture_id=picture_id)
        if focus:
            log.exam_state = json.dumps({"focus": focus}, ensure_ascii=False)
        s.add(log)
        s.commit()
        s.refresh(log)
        return {
            "session_id": log.id, "mode": mode, "persona": persona, "picture_id": picture_id,
            "theme": {"id": theme["id"], "title_en": theme["title_en"], "title_lb": theme.get("title_lb", "")},
            "reply_lb": opening.get("reply_lb", "Moien!"),
            "reply_en": opening.get("reply_en", "Hello!"),
            "focus": [{"skill_id": f["skill_id"], "label": f["label"]} for f in focus],
        }


@router.post("/turn")
def turn(req: TurnReq):
    if not req.text.strip():
        raise HTTPException(400, "empty text")
    with get_session() as s:
        log = s.get(SessionLog, req.session_id)
        if not log:
            raise HTTPException(404, "session not found")
        prof = s.get(Profile, 1)
        rows = s.exec(select(Turn).where(Turn.session_id == req.session_id).order_by(Turn.id)).all()
        history = []
        for r in rows:
            history.append({"role": "user", "text": r.user_text})
            history.append({"role": "model", "text": r.tutor_text})
        picture = content.get_picture(log.picture_id) if log.mode == "picture" else None
        try:
            out = get_brain().reply(history=history, user_text=req.text, mode=log.mode,
                                    theme=log.theme or "everyday life",
                                    level=prof.speaking_level,
                                    register=_register(log.mode, log.persona), persona=log.persona,
                                    picture=picture, focus=_stored_focus(log))
        except BrainBusy as e:
            _busy(e)          # 503 — frontend keeps the message + retry
        except BrainError as e:
            raise HTTPException(500, str(e))
        t = Turn(session_id=req.session_id, user_text=req.text, tutor_text=out.get("reply_lb", ""))
        s.add(t)
        log.turns += 1
        s.commit()
        s.refresh(t)
        return {"turn_id": t.id, "reply_lb": out.get("reply_lb", ""), "reply_en": out.get("reply_en", "")}


@router.post("/feedback")
def feedback(req: FeedbackReq):
    """Correction for the user's last message. Best-effort: a busy model just yields
    no feedback (the conversation already continued)."""
    with get_session() as s:
        log = s.get(SessionLog, req.session_id)
        if not log:
            raise HTTPException(404, "session not found")
        prof = s.get(Profile, 1)
        try:
            fb = get_brain().feedback(user_text=req.user_text, last_tutor=req.last_tutor,
                                      level=prof.speaking_level,
                                      register=_register(log.mode, log.persona))
        except (BrainBusy, BrainError):
            return {"correction": "", "errors": [], "vocab": [], "vocab_added": [],
                    "verified": True, "verify_note": ""}

        # persist recurring errors
        for e in fb.get("errors", []) or []:
            if not (e.get("correct") or e.get("wrong")):
                continue
            existing = s.exec(select(ErrorItem).where(
                ErrorItem.wrong == e.get("wrong", ""),
                ErrorItem.correct == e.get("correct", ""))).first()
            if existing:
                existing.count += 1
            else:
                s.add(ErrorItem(category=e.get("category", ""), wrong=e.get("wrong", ""),
                                correct=e.get("correct", ""), note=e.get("note", "")))
        # auto-add verified vocab
        added = []
        for v in fb.get("vocab", []) or []:
            lb = (v.get("lb") or "").strip()
            if lb and not s.exec(select(Vocab).where(Vocab.lb == lb)).first():
                s.add(Vocab(lb=lb, en=v.get("en", ""), source="conversation"))
                added.append(lb)

        # --- WEAK SPOTS: tag this turn onto the closed taxonomy ----------
        # At most ONE miss per skill per turn, so recurrence-gating measures
        # repetition ACROSS turns, not within one. Only verified signals enter.
        _record_weak_spots(s, req.session_id, req.user_text, fb)

        s.commit()
        resp = {"correction": fb.get("correction", ""), "errors": fb.get("errors", []),
                "vocab": fb.get("vocab", []), "vocab_added": added,
                # Deterministic grounding flags (whether corrections were confirmed).
                "verified": fb.get("verified", True),
                "verify_note": fb.get("verify_note", "")}

        # Picture mode: also report checklist coverage + suggestions for the scene.
        if log.mode == "picture":
            picture = content.get_picture(log.picture_id)
            expected_points = picture.get("expected_points", []) if picture else []
            transcript = _picture_transcript(s, req.session_id, req.user_text)
            try:
                pic = get_brain().picture_feedback(transcript=transcript,
                                                   expected_points=expected_points)
                resp["coverage"] = pic.get("coverage", {})
                resp["suggestions"] = pic.get("suggestions", [])
            except (BrainBusy, BrainError):
                resp["coverage"] = {p.get("key"): False for p in expected_points if p.get("key")}
                resp["suggestions"] = []
        return resp


@router.post("/end")
def end(req: TurnReq):
    with get_session() as s:
        log = s.get(SessionLog, req.session_id)
        if not log:
            raise HTTPException(404, "session not found")
        errors = [{"category": e.category, "wrong": e.wrong, "correct": e.correct,
                   "note": e.note, "count": e.count}
                  for e in s.exec(select(ErrorItem).order_by(ErrorItem.count.desc())).all()[:8]]
        summary = get_brain().session_summary(errors, log.turns)
        log.summary = summary

        # WEAK SPOTS: picture-mode coverage is a DETERMINISTIC signal — record the
        # final coverage map ONCE per session (a covered bucket heals its picture
        # skill, a missed bucket is a miss). Best-effort: a busy model just skips it.
        if log.mode == "picture" and log.picture_id:
            picture = content.get_picture(log.picture_id)
            expected_points = picture.get("expected_points", []) if picture else []
            if expected_points:
                transcript = _picture_transcript(s, req.session_id, "")
                try:
                    cov = get_brain().picture_feedback(
                        transcript=transcript, expected_points=expected_points).get("coverage", {})
                    skills.record_picture_coverage(s, cov, source="picture",
                                                   session_id=req.session_id)
                except (BrainBusy, BrainError):
                    pass

        s.add(log)
        s.commit()
        # Actionable recap (brief): this session's 1-3 key mistakes with their
        # corrections + recurring flags, what returns later, and the Fix-My-
        # Mistakes hand-off count.
        return {"summary": summary, "turns": log.turns,
                "recap": skills.session_recap(s, req.session_id)}

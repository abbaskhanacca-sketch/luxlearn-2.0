"""AI-examiner mock exam — a timed mock of the real A2 Sproochentest oral exam.

Distinct from /api/converse: this is a STRUCTURED, TIMED, SCORED flow with no
live correction (exam conditions). It composes existing pieces — the strict
examiner persona (brain.PERSONAS['examiner'] via brain.exam_turn), the curated
topic question bank (content.theme_questions) and the picture round
(content.get_picture / app/data/pictures.json).

PHASE MACHINE (string `phase`):  intro -> topic_qa -> picture -> wrap
  - intro:    examiner greets formally (Dir/Iech) + picks a topic, asks Q1.
  - topic_qa: ~4-6 curated questions + probes; NO live correction.
  - picture:  examiner asks the candidate to describe a scene; the turn carries
              a `picture` object so the UI can render it.
  - wrap:     examiner closes; the client then calls /end to grade.

Timing: the server sets a per-phase `deadline_ts` (epoch seconds) and returns
`time_remaining` (seconds). A phase advances when its question budget is spent
OR its deadline passes. config.EXAM_PHASE_SECONDS holds the defaults; examStart
`{ short: true }` uses the shorter (~120s) variant for a quick daily mock.

  POST /start  -> open SessionLog(kind="exam"), pick topic, seed questions, return intro
  POST /turn   -> advance the machine, return the next examiner question (NO feedback)
  POST /end    -> grade the accumulated transcript -> { result: RUBRIC }

A busy model returns HTTP 503 (the session + transcript are preserved, the
client may retry), never a 500 — exam progress is never dropped.
"""
import json
import time

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import select

from ..db import get_session, Profile, SessionLog, Turn, ErrorItem
from ..brain import get_brain, BrainBusy, BrainError
from .. import content, config, skills

router = APIRouter(prefix="/api/exam", tags=["exam"])

# The ordered phase machine. intro/wrap are brief framing turns folded into the
# topic_qa timer; only topic_qa and picture carry their own phase deadline.
PHASES = ["intro", "topic_qa", "picture", "wrap"]
_TIMED_PHASES = {"topic_qa", "picture"}


# ---- helpers ----------------------------------------------------------------

def _busy(e: Exception):
    raise HTTPException(503, "The examiner is busy right now — your exam is saved, tap retry.")


def _phase_seconds(short: bool) -> dict:
    variant = "short" if short else "default"
    return config.EXAM_PHASE_SECONDS.get(variant, config.EXAM_PHASE_SECONDS["default"])


def _deadline_for(phase: str, secs: dict) -> int | None:
    """Epoch-seconds deadline for a phase, or None for the untimed framing phases."""
    if phase not in _TIMED_PHASES:
        return None
    return int(time.time()) + int(secs.get(phase, 0))


def _time_remaining(deadline_ts: int | None) -> int | None:
    if deadline_ts is None:
        return None
    return max(0, int(deadline_ts) - int(time.time()))


def _load_state(log: SessionLog) -> dict:
    return json.loads(log.exam_state) if log.exam_state else {}


def _save_state(log: SessionLog, state: dict) -> None:
    log.exam_state = json.dumps(state, ensure_ascii=False)


def _history(s, session_id: int) -> list[dict]:
    """Prior exchanges as [{role, text}] (examiner=model, candidate=user)."""
    rows = s.exec(select(Turn).where(Turn.session_id == session_id).order_by(Turn.id)).all()
    history: list[dict] = []
    for r in rows:
        if (r.user_text or "").strip():
            history.append({"role": "user", "text": r.user_text})
        if (r.tutor_text or "").strip():
            history.append({"role": "model", "text": r.tutor_text})
    return history


def _transcript(s, session_id: int) -> str:
    """The candidate's words across the whole exam (their turns only)."""
    rows = s.exec(select(Turn).where(Turn.session_id == session_id).order_by(Turn.id)).all()
    return "\n".join(r.user_text for r in rows if (r.user_text or "").strip())


def _pick_topic(topic_id: str | None) -> dict:
    """A curated theme with a non-empty question bank: the requested one if it
    has questions, else a random theme that does (so topic_qa always has material)."""
    themes = {t["id"]: t for t in content.load_themes()}
    if topic_id and topic_id in themes and content.theme_questions(topic_id):
        return themes[topic_id]
    import random
    candidates = [t for t in content.load_themes() if content.theme_questions(t["id"])]
    return random.choice(candidates) if candidates else content.pick_theme()


def _seed_questions(topic_id: str) -> list[dict]:
    """4-6 curated questions from the topic bank (budget = EXAM_TOPIC_QUESTIONS,
    clamped to what the bank holds)."""
    bank = content.theme_questions(topic_id)
    n = max(4, min(config.EXAM_TOPIC_QUESTIONS, len(bank))) if bank else 0
    return bank[:n]


def _scene_dict(scene: dict | None) -> dict | None:
    """The `picture` object the UI renders during the picture phase."""
    if not scene:
        return None
    return {"id": scene.get("id"), "file": scene.get("file"),
            "title_en": scene.get("title_en")}


# ---- request models ---------------------------------------------------------

class StartReq(BaseModel):
    # The frontend (aiApi.examStart) sends `topic_id`; accept that JSON key while
    # keeping the `topicId` attr name. Also tolerate a literal `topicId` payload.
    topic_id: str | None = Field(default=None, alias="topicId")
    short: bool = False              # quick daily mock -> ~120s phases

    model_config = {"populate_by_name": True}

    @property
    def topicId(self) -> str | None:  # noqa: N802 — back-compat accessor used below
        return self.topic_id


class TurnReq(BaseModel):
    session_id: int
    text: str


class EndReq(BaseModel):
    session_id: int


# ---- endpoints --------------------------------------------------------------

@router.post("/start")
def start(req: StartReq):
    topic = _pick_topic(req.topicId)
    questions = _seed_questions(topic["id"])
    secs = _phase_seconds(req.short)

    # Pick the picture scene up-front so the phase machine is fully determined.
    # Prefer a photo from the SAME topic as the interview (the catalog tags each
    # picture with a `topic` = theme id), else fall back to any scene.
    pictures = content.list_pictures()
    scene = None
    if pictures:
        import random
        on_topic = [p for p in pictures if p.get("topic") == topic["id"]]
        scene = random.choice(on_topic or pictures)

    with get_session() as s:
        try:
            out = get_brain().exam_turn(history=[], topic=topic["title_en"],
                                        phase="intro", picture_ctx=None)
        except BrainBusy as e:
            _busy(e)
        except BrainError as e:
            raise HTTPException(500, str(e))

        # Entering topic_qa: its deadline starts now (intro folds into it).
        deadline_ts = _deadline_for("topic_qa", secs)
        state = {
            "phase": "topic_qa",          # we have just delivered the intro question
            "short": req.short,
            "secs": secs,
            "topic_id": topic["id"],
            "topic_title": topic["title_en"],
            "questions": questions,        # curated bank (unused beyond budget sizing)
            "topic_budget": len(questions),
            "topic_asked": 1,              # the intro question counts toward the budget
            "picture_id": scene.get("id") if scene else None,
            "picture_asked": False,
            "deadline_ts": deadline_ts,
        }
        log = SessionLog(kind="exam", mode="exam", theme=topic["title_en"],
                         persona="examiner",
                         picture_id=scene.get("id") if scene else None)
        _save_state(log, state)
        s.add(log)
        s.commit()
        s.refresh(log)
        # Record the examiner's opening line as a model turn (no candidate text yet).
        s.add(Turn(session_id=log.id, user_text="", tutor_text=out.get("question_lb", "")))
        log.turns += 1
        s.commit()

        return {
            "session_id": log.id,
            "phase": "intro",
            "examiner": {"name": "INLL Examiner",
                         "greeting": out.get("question_lb", "Gudde Mëtteg.")},
            "question": out.get("question_lb", ""),
            "question_en": out.get("question_en", ""),
            "topic": {"id": topic["id"], "title_lb": topic.get("title_lb", ""),
                      "title_en": topic["title_en"]},
            "deadline_ts": deadline_ts,
            "time_remaining": _time_remaining(deadline_ts),
        }


@router.post("/turn")
def turn(req: TurnReq):
    if not req.text.strip():
        raise HTTPException(400, "empty text")
    with get_session() as s:
        log = s.get(SessionLog, req.session_id)
        if not log or log.kind != "exam":
            raise HTTPException(404, "exam session not found")
        state = _load_state(log)
        if not state or state.get("phase") == "wrap":
            raise HTTPException(409, "exam already finished — call /end to grade")

        # Persist the candidate's answer FIRST so it is never lost on a busy model.
        s.add(Turn(session_id=req.session_id, user_text=req.text.strip(), tutor_text=""))
        s.commit()

        # --- advance the phase machine (budget spent OR deadline passed) -----
        phase = state["phase"]
        secs = state.get("secs") or _phase_seconds(state.get("short", False))
        deadline_passed = (state.get("deadline_ts") is not None
                           and time.time() >= state["deadline_ts"])

        if phase == "topic_qa":
            state["topic_asked"] = state.get("topic_asked", 0) + 1
            budget_spent = state["topic_asked"] >= state.get("topic_budget", 0)
            if budget_spent or deadline_passed:
                phase = "picture"
                state["deadline_ts"] = _deadline_for("picture", secs)
        elif phase == "picture":
            # One describe-the-scene exchange (optionally a probe) then wrap.
            if state.get("picture_asked") or deadline_passed:
                phase = "wrap"
                state["deadline_ts"] = None
            state["picture_asked"] = True
        state["phase"] = phase

        # --- produce the next examiner turn for the (possibly new) phase ----
        scene = content.get_picture(state.get("picture_id"))
        picture_ctx = scene if phase == "picture" else None
        history = _history(s, req.session_id)
        try:
            out = get_brain().exam_turn(history=history, topic=state.get("topic_title", ""),
                                        phase=phase, picture_ctx=picture_ctx)
        except BrainBusy as e:
            _save_state(log, state)   # keep machine state; candidate text already saved
            s.add(log)
            s.commit()
            _busy(e)
        except BrainError as e:
            raise HTTPException(500, str(e))

        # Record the examiner's line as a model turn.
        s.add(Turn(session_id=req.session_id, user_text="", tutor_text=out.get("question_lb", "")))
        log.turns += 1
        _save_state(log, state)
        s.add(log)
        s.commit()

        resp = {
            "phase": phase,
            "question": out.get("question_lb", ""),
            "question_en": out.get("question_en", ""),
            "deadline_ts": state.get("deadline_ts"),
            "time_remaining": _time_remaining(state.get("deadline_ts")),
        }
        if phase == "picture":
            resp["picture"] = _scene_dict(scene)
        return resp


@router.post("/end")
def end(req: EndReq):
    with get_session() as s:
        log = s.get(SessionLog, req.session_id)
        if not log or log.kind != "exam":
            raise HTTPException(404, "exam session not found")

        # Idempotent: if already graded, return the stored rubric.
        if log.exam_result:
            return {"result": json.loads(log.exam_result)}

        state = _load_state(log)
        transcript = _transcript(s, req.session_id)
        errors = [{"category": e.category, "wrong": e.wrong, "correct": e.correct,
                   "note": e.note, "count": e.count}
                  for e in s.exec(select(ErrorItem).order_by(ErrorItem.count.desc())).all()[:12]]

        # Optional picture coverage for the grader (closed key set from the scene).
        picture_coverage = None
        scene = content.get_picture(state.get("picture_id"))
        if scene:
            keys = [p.get("key") for p in scene.get("expected_points", []) or [] if p.get("key")]
            if keys:
                try:
                    pic = get_brain().picture_feedback(
                        transcript=transcript, expected_points=scene.get("expected_points", []))
                    picture_coverage = pic.get("coverage", {})
                except (BrainBusy, BrainError):
                    picture_coverage = None

        try:
            result = get_brain().exam_grade(transcript=transcript, errors=errors,
                                            topic=state.get("topic_title", log.theme or ""),
                                            picture_coverage=picture_coverage)
        except BrainBusy as e:
            _busy(e)              # 503 — transcript preserved, client may retry /end
        except BrainError as e:
            raise HTTPException(500, str(e))

        log.exam_result = json.dumps(result, ensure_ascii=False)
        state["phase"] = "wrap"
        _save_state(log, state)
        log.summary = result.get("formative_note", "")

        # WEAK SPOTS: the picture round's coverage is a DETERMINISTIC signal —
        # fold the final coverage map into the ledger (covered = healing rep,
        # missed = miss on the mapped picture skill). Recorded once, at grade time.
        if picture_coverage:
            skills.record_picture_coverage(s, picture_coverage, source="exam",
                                           session_id=req.session_id)

        s.add(log)
        s.commit()
        # Post-exam recap (NEVER live coaching — this only appears after grading):
        # this exam's recorded weak-spot mistakes + the Fix-My-Mistakes hand-off.
        return {"result": result, "recap": skills.session_recap(s, req.session_id)}

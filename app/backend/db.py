"""SQLite data model (SQLModel) + session helpers."""
from datetime import datetime, timezone
from typing import Optional
from sqlmodel import SQLModel, Field, create_engine, Session, text
from .config import DB_PATH


def now() -> datetime:
    return datetime.now(timezone.utc)


class Profile(SQLModel, table=True):
    """Single-user profile + adaptive state. Always row id=1."""
    id: Optional[int] = Field(default=1, primary_key=True)
    speaking_level: str = "A1"      # estimated CEFR, target A2
    listening_level: str = "A1"     # estimated CEFR, target B1
    lb_ratio: float = 0.25          # 0..1 how much Luxembourgish the tutor uses
    correction_mode: str = "gentle"  # immersion | gentle | strict
    created_at: datetime = Field(default_factory=now)


class SessionLog(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    kind: str = "converse"           # converse | listening | vocab | exam
    mode: str = "interview"          # interview | picture | roleplay | free (exam rides on kind)
    theme: str = ""                  # conversation theme (English title)
    persona: Optional[str] = None    # roleplay sub-flavor id (examiner|neighbor|receptionist); null otherwise
    picture_id: Optional[str] = None  # picture-mode scene id (bus_stop|cafe_terrace|...); null otherwise
    exam_state: Optional[str] = None  # exam-only: JSON-encoded phase machine (phase, budgets, deadline_ts, topic, picture)
    exam_result: Optional[str] = None  # exam-only: JSON-encoded final RUBRIC produced at /end
    started_at: datetime = Field(default_factory=now)
    turns: int = 0
    summary: str = ""                # end-of-session debrief (English)


class Turn(SQLModel, table=True):
    """One exchange in a conversation."""
    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: int = Field(index=True)
    created_at: datetime = Field(default_factory=now)
    user_text: str = ""              # what the ASR heard / user typed
    tutor_text: str = ""             # Luxembourgish reply
    correction: str = ""             # English recast / note (may be empty)


class ErrorItem(SQLModel, table=True):
    """A normalized recurring mistake, counted over time.

    LEGACY raw-recast log: the tutor's free-form correction categories
    (grammar|vocab|gender|wordorder|spelling), kept as-is so session_summary +
    exam_grade keep working. The Weak-Spots engine layers SKILL-TAGGED tracking
    on top via Mistake + SkillState (below) — see app/backend/skills.py."""
    id: Optional[int] = Field(default=None, primary_key=True)
    category: str = ""               # grammar | vocab | gender | wordorder | spelling
    wrong: str = ""
    correct: str = ""
    note: str = ""
    count: int = 1
    last_seen: datetime = Field(default_factory=now)


class Mistake(SQLModel, table=True):
    """One skill-tagged mistake EVENT — the append-only Weak-Spots ledger.

    Every mistake is tagged to exactly one `skill_id` from the FIXED taxonomy
    (app/data/skills.json). Deterministic sources (lessons, picture-coverage,
    German/French intrusion) tag directly; spoken/exam errors are mapped onto the
    closed list by the LLM, verified-only. Aggregated into SkillState."""
    id: Optional[int] = Field(default=None, primary_key=True)
    skill_id: str = Field(index=True)        # a taxonomy id from app/data/skills.json
    source: str = "conversation"             # lesson | conversation | exam | picture
    wrong: str = ""                          # the learner's form (may be empty for a coverage gap)
    correct: str = ""                        # the correct form (may be empty)
    note: str = ""                           # short English note
    verified: bool = False                   # passed the grounding gate OR deterministic source
    session_id: Optional[int] = None
    created_at: datetime = Field(default_factory=now, index=True)


class SkillState(SQLModel, table=True):
    """Per-skill aggregate + conservative, self-healing lifecycle.

    One row per taxonomy skill ever observed. Drives the exam-impact ranking and
    the Weak-Spots card/screen. Lifecycle (HANDOFF.md §6 decision 6): >=2
    verified/deterministic misses -> 'weak'; >=3 consecutive correct reps ->
    'resolved'; old misses decay in the priority score; dismissible."""
    skill_id: str = Field(primary_key=True)  # a taxonomy id from app/data/skills.json
    mistake_count: int = 0                   # verified/deterministic misses accumulated
    correct_streak: int = 0                  # consecutive correct reps since the last miss
    total_correct: int = 0                   # lifetime correct reps (stats)
    status: str = "watch"                    # watch | weak | resolved | dismissed
    last_mistake_at: Optional[datetime] = None
    next_review_at: Optional[datetime] = None  # spaced-review due time (NULL = due now)
    reopen_count: int = 0                    # times a resolved spot recurred (history preserved)
    mistakes_at_dismiss: int = 0             # mistake_count snapshot at the last dismiss (re-promotion)
    first_seen: datetime = Field(default_factory=now)
    updated_at: datetime = Field(default_factory=now)
    dismissed_at: Optional[datetime] = None


class Vocab(SQLModel, table=True):
    """A vocabulary item with SM-2 spaced-repetition state."""
    id: Optional[int] = Field(default=None, primary_key=True)
    lb: str = Field(index=True)      # Luxembourgish word/phrase (lemma)
    en: str = ""                     # English gloss
    theme: str = ""
    example: str = ""                # example sentence (LB)
    # SM-2 fields
    ease: float = 2.5
    interval: int = 0                # days
    reps: int = 0
    lapses: int = 0
    due: datetime = Field(default_factory=now)
    added_at: datetime = Field(default_factory=now)
    source: str = "seed"             # seed | conversation | manual


_engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})


def _ensure_columns() -> None:
    """Additive, non-breaking migrations for columns added after a DB already
    exists (create_all only creates missing TABLES, not missing columns)."""
    with Session(_engine) as s:
        cols = {r[1] for r in s.exec(text("PRAGMA table_info(sessionlog)")).all()}
        changed = False
        if cols:  # table exists — backfill columns added since
            if "persona" not in cols:
                s.exec(text("ALTER TABLE sessionlog ADD COLUMN persona VARCHAR"))
                changed = True
            if "picture_id" not in cols:
                s.exec(text("ALTER TABLE sessionlog ADD COLUMN picture_id VARCHAR"))
                changed = True
            if "exam_state" not in cols:
                s.exec(text("ALTER TABLE sessionlog ADD COLUMN exam_state VARCHAR"))
                changed = True
            if "exam_result" not in cols:
                s.exec(text("ALTER TABLE sessionlog ADD COLUMN exam_result VARCHAR"))
                changed = True
        sk_cols = {r[1] for r in s.exec(text("PRAGMA table_info(skillstate)")).all()}
        if sk_cols:
            if "next_review_at" not in sk_cols:
                s.exec(text("ALTER TABLE skillstate ADD COLUMN next_review_at TIMESTAMP"))
                changed = True
            if "reopen_count" not in sk_cols:
                s.exec(text("ALTER TABLE skillstate ADD COLUMN reopen_count INTEGER DEFAULT 0"))
                changed = True
        if changed:
            s.commit()


def init_db() -> None:
    SQLModel.metadata.create_all(_engine)
    _ensure_columns()
    # ensure the single profile row exists
    with Session(_engine) as s:
        if not s.get(Profile, 1):
            s.add(Profile(id=1))
            s.commit()


def get_session() -> Session:
    return Session(_engine)

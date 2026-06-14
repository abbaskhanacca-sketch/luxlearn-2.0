"""Curated content backbone: official Sproochentest themes + seed vocabulary.

The themes/vocab are the fixed, accurate anchor; Gemini generates infinite
practice grounded in them. Seed vocab is intentionally small and high-confidence
— flagged for LOD validation and expanded as you learn.
"""
import json
import random
from functools import lru_cache
from pathlib import Path
from sqlmodel import select
from .config import DATA_DIR, ROOT
from .db import Vocab


@lru_cache(maxsize=1)
def trusted_vocab() -> list[dict]:
    """The existing LuxLearn lod.lu-validated vocabulary — used to ground/verify
    the tutor's Luxembourgish. Returns [{lb, en}]. Empty if not found."""
    p = Path(ROOT) / "src" / "data" / "data.json"
    if not p.exists():
        return []
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
        return [{"lb": v.get("luxembourgish", ""), "en": v.get("english", "")}
                for v in d.get("vocabulary", []) if v.get("luxembourgish")]
    except Exception:
        return []


@lru_cache(maxsize=1)
def trusted_word_list() -> str:
    """Compact comma-separated trusted Luxembourgish words for prompt grounding."""
    words = [v["lb"] for v in trusted_vocab()]
    return ", ".join(words)


@lru_cache(maxsize=1)
def load_themes() -> list[dict]:
    return json.loads((DATA_DIR / "themes.json").read_text(encoding="utf-8"))


def pick_theme() -> dict:
    return random.choice(load_themes())


def theme_titles() -> list[str]:
    return [t["title_en"] for t in load_themes()]


@lru_cache(maxsize=1)
def _themes_by_id() -> dict[str, dict]:
    return {t["id"]: t for t in load_themes()}


def theme_questions(theme_id: str) -> list[dict]:
    """Curated, hand-verified examiner questions for a theme.

    Returns the question bank seeded verbatim from the Module-4 topics — each
    item is `{lb, en, follow_ups[]}`. Empty list for an unknown theme. The
    questions are the trusted anchor (do NOT let the LLM invent Luxembourgish);
    a theme flagged `needs_review` carries reconstructed/thin questions that are
    not yet exam-trustworthy (see the theme's `note`)."""
    t = _themes_by_id().get(theme_id)
    return list(t.get("questions", [])) if t else []


@lru_cache(maxsize=1)
def load_pictures() -> list[dict]:
    """The picture-description scenes (app/data/pictures.json) — an ARRAY of
    scenes, each `{id, file, title_en, scene_tags[], expected_points[{key,label_en}]}`.
    Empty list if the file isn't present yet (frontend/integration owns the asset)."""
    p = DATA_DIR / "pictures.json"
    if not p.exists():
        return []
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


@lru_cache(maxsize=1)
def _pictures_by_id() -> dict[str, dict]:
    return {p["id"]: p for p in load_pictures() if p.get("id")}


def list_pictures() -> list[dict]:
    """All picture scenes (see load_pictures)."""
    return load_pictures()


def get_picture(picture_id: str | None) -> dict | None:
    """One scene dict (incl. expected_points) by id, or None for unknown/missing id."""
    if not picture_id:
        return None
    return _pictures_by_id().get(picture_id)


LISTENING_GENRES = ["radio message", "everyday conversation", "topic presentation"]


def pick_genre() -> str:
    return random.choice(LISTENING_GENRES)


def seed_vocab_if_empty(session) -> int:
    existing = session.exec(select(Vocab)).first()
    if existing:
        return 0
    items = json.loads((DATA_DIR / "seed_vocab.json").read_text(encoding="utf-8"))
    for it in items:
        session.add(Vocab(lb=it["lb"], en=it["en"], theme=it.get("theme", ""),
                          example=it.get("example", ""), source="seed"))
    session.commit()
    return len(items)

"""Fix-My-Mistakes — the adaptive mistake-review session (Weak-Spots Phase 2).

Builds a short active-recall drill (5-10 items) from the spots that are DUE in
the spaced-review schedule (skills.due_weak_spots), grades answers SERVER-SIDE
with deterministic rules wherever possible, and folds the results back into the
one shared ledger (skills.record_observation) — so flashcards, lessons, tutor,
picture practice, mock exams and this drill all feed the same learning history.

  POST /api/fix/start    -> build a session {session_id, items[]} (answers redacted)
  POST /api/fix/attempt  -> grade one answer; FIRST graded attempt per skill is
                            recorded in the ledger (retries are practice only)
  POST /api/fix/end      -> recap {independent, with_help, missed, improving,
                            resolved, next_due}
  GET  /api/fix/due      -> {count} for badges/recap CTAs

HONESTY RULES (brief): deterministic grading is verified by construction; the
only LLM-graded item kind (picture coverage) records nothing when the model is
unavailable — an ungraded answer is returned to the learner, never taught.
Session state lives in SessionLog.exam_state (SQLite) so it survives restarts.
"""
from __future__ import annotations

import json
import random
import re

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..db import get_session, SessionLog, SkillState
from ..brain import get_brain, BrainBusy, BrainError
from .. import content, grounding, skills

router = APIRouter(prefix="/api/fix", tags=["fix-mistakes"])

SESSION_MIN, SESSION_MAX = 5, 8     # ~5-10 due items per session (brief)
MAX_ITEMS_PER_SKILL = 2

# Reason/elaboration markers for the deterministic discourse heuristics. The
# grading rule is TRANSPARENT (echoed to the learner), not a hidden judgement.
REASON_MARKERS = ("well", "duerfir", "dofir", "beispill", "awer", "mä")
FORMAL_TOKENS = ("dir", "iech", "är", "ärt", "ären")
INFORMAL_TOKENS = ("du", "dech", "däin", "deng", "däi")
ARTICLES = ("de", "den", "d'", "dem", "der", "d", "eng", "en", "e", "ee")

PICTURE_PROMPTS = {
    "picture-people": "Who is in the picture? Describe the people — how many, and what they look like. Say at least 2 sentences in Luxembourgish.",
    "picture-place": "Where is this? Describe the place, and use position words (op, ënner, niewent, virun...). Say at least 2 sentences in Luxembourgish.",
    "picture-actions": "What is happening? Describe the actions you can see. Say at least 2 sentences in Luxembourgish.",
    "picture-inference": "What do you think is happening, or what happens next? Make a guess (Ech mengen... / Vläicht...). Say at least 2 sentences in Luxembourgish.",
    "picture-weather-time": "Describe the weather and the time of day in the picture. Say at least 2 sentences in Luxembourgish.",
}


# ---- text normalisation + lenient matching ----------------------------------

def _norm(text: str) -> str:
    t = (text or "").strip().lower()
    t = re.sub(r"[.,!?;:\"„“”]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def _strip_articles(t: str) -> str:
    toks = t.replace("d'", "d' ").split()
    while toks and toks[0].rstrip("'") in [a.rstrip("'") for a in ARTICLES]:
        toks = toks[1:]
    return " ".join(toks)


def answer_matches(expected: str, answer: str, *, allow_article_strip: bool = True) -> bool:
    """Deterministic lenient match: exact normalized, contained in a longer
    answer, or (when allowed) equal once leading articles are stripped from
    both sides. Callers must DISABLE article-stripping when the article itself
    is what's being tested (noun-gender corrections), or any article passes."""
    e, a = _norm(expected), _norm(answer)
    if not e or not a:
        return False
    if e == a:
        return True
    if len(e.split()) > 1 and e in a:
        return True
    if len(a.split()) > len(e.split()) and f" {e} " in f" {a} ":
        return True
    if not allow_article_strip:
        return False
    return _strip_articles(e) == _strip_articles(a) and _strip_articles(e) != ""


def _tokens(text: str) -> set[str]:
    return set(_norm(text).replace("d'", "d' ").split())


# ---- exercise builder --------------------------------------------------------

def _why_line(spot: dict) -> str:
    n = spot.get("mistake_count", 0)
    src = ""
    for ex in spot.get("examples", []) or []:
        if ex.get("source"):
            src = {"lesson": "in a lesson", "conversation": "talking with the tutor",
                   "exam": "in a mock exam", "picture": "describing a picture",
                   "flashcard": "in flashcards"}.get(ex["source"], "")
            break
    impact = "high exam impact" if spot.get("exam_weight", 1) >= 4 else (
        "medium exam impact" if spot.get("exam_weight", 1) == 3 else "lower exam impact")
    parts = [f"Missed {n}×" if n != 1 else "Missed once"]
    if src:
        parts.append(f"last {src}")
    parts.append(impact)
    return " · ".join(parts)


def _exam_question(rng: random.Random) -> dict | None:
    """One curated Sproochentest question {lb, en} for the discourse prompts."""
    themed = [t for t in content.load_themes() if content.theme_questions(t["id"])]
    if not themed:
        return None
    t = rng.choice(themed)
    q = rng.choice(content.theme_questions(t["id"]))
    return {"lb": q.get("lb", ""), "en": q.get("en", ""), "theme": t.get("title_en", "")}


def _junk(p) -> bool:
    """Ledger corrections occasionally hold junk like 'null' (an LLM artifact);
    never surface those as answer options."""
    return (not isinstance(p, str) or len(p.strip()) < 2
            or p.strip().lower() in ("null", "none", "n/a", "-"))


def _distractors(rng: random.Random, s, expected: str, pool_extra: list[str]) -> list[str]:
    """Two plausible wrong options for the easier multiple-choice step."""
    pool = [p for p in pool_extra if not _junk(p) and _norm(p) != _norm(expected)]
    vocab = [v["lb"] for v in content.trusted_vocab()]
    rng.shuffle(vocab)
    for w in vocab:
        if len(pool) >= 8:
            break
        if _norm(w) != _norm(expected) and w not in pool:
            pool.append(w)
    rng.shuffle(pool)
    return pool[:2]


def _en_gloss(lb: str) -> str:
    for v in content.trusted_vocab():
        if _norm(v.get("lb", "")) == _norm(lb):
            return v.get("en", "")
    return ""


def build_items(s, spots: list[dict], rng: random.Random) -> list[dict]:
    """Deterministic drill items from due weak spots. Each item carries its full
    grading spec (kind, expected, target); the API redacts answers before
    sending items to the client."""
    items: list[dict] = []
    corrections_pool = [ex.get("correct", "") for sp in spots
                        for ex in (sp.get("examples") or []) if ex.get("correct")]

    for spot in spots:
        sid = spot["skill_id"]
        cat = spot["category"]
        examples = [ex for ex in (spot.get("examples") or [])
                    if ex.get("wrong") or ex.get("correct")]
        made = 0

        # 1) Concrete recorded corrections -> produce-the-correction recall.
        for ex in examples:
            if made >= MAX_ITEMS_PER_SKILL:
                break
            wrong, correct = ex.get("wrong", ""), ex.get("correct", "")
            if correct and wrong:
                gloss = _en_gloss(correct)
                # NEVER leak the answer pre-recall: drop the stored note when it
                # contains the correct form (notes often quote the correction).
                note = ex.get("note", "")
                if correct.lower() in note.lower():
                    note = ""
                items.append({
                    "item_id": f"{sid}:{made}", "skill_id": sid,
                    "label": spot["label"], "category": cat,
                    "why": _why_line(spot), "kind": "recall_correction",
                    "prompt_en": "Last time you said the crossed-out form. Say or type the correct Luxembourgish.",
                    "context_lb": wrong,
                    "context_en": note or (f"({gloss})" if gloss else ""),
                    "expected": correct,
                    "choices": None,   # filled lazily on a wrong attempt
                    "_pool": _distractors(rng, s, correct, corrections_pool),
                })
                made += 1
            elif correct and not wrong and sid == "vocabulary-range":
                gloss = _en_gloss(correct) or (ex.get("note", "").replace("flashcard:", "").strip())
                if gloss:
                    items.append({
                        "item_id": f"{sid}:{made}", "skill_id": sid,
                        "label": spot["label"], "category": cat,
                        "why": _why_line(spot), "kind": "translate_to_lb",
                        "prompt_en": f"What is “{gloss}” in Luxembourgish?",
                        "context_lb": "", "context_en": gloss,
                        "expected": correct, "choices": None,
                        "_pool": _distractors(rng, s, correct, corrections_pool),
                    })
                    made += 1
            elif wrong and not correct and sid == "language-intrusion":
                items.append({
                    "item_id": f"{sid}:{made}", "skill_id": sid,
                    "label": spot["label"], "category": cat,
                    "why": _why_line(spot), "kind": "no_intrusion",
                    "prompt_en": f"You used “{wrong}” (German/French). Say the same thing again — in Luxembourgish only.",
                    "context_lb": wrong, "context_en": ex.get("note", ""),
                    "expected": None, "choices": None, "_pool": [],
                })
                made += 1

        # 2) Skills without a usable wrong/correct pair -> structured prompts.
        if made == 0:
            if cat == "picture":
                pics = content.list_pictures()
                if pics:
                    scene = rng.choice(pics)
                    items.append({
                        "item_id": f"{sid}:0", "skill_id": sid,
                        "label": spot["label"], "category": cat,
                        "why": _why_line(spot), "kind": "picture_prompt",
                        "prompt_en": PICTURE_PROMPTS.get(sid, "Describe the picture in Luxembourgish — at least 2 sentences."),
                        "picture": {"id": scene.get("id"), "file": scene.get("file"),
                                    "title_en": scene.get("title_en")},
                        "context_lb": "", "context_en": "",
                        "expected": None, "choices": None, "_pool": [],
                        "_expected_points": scene.get("expected_points", []),
                    })
            elif sid == "register":
                items.append({
                    "item_id": f"{sid}:0", "skill_id": sid,
                    "label": spot["label"], "category": cat,
                    "why": _why_line(spot), "kind": "register_prompt",
                    "prompt_en": "Ask the examiner politely how they are — use the FORMAL form (Dir / Iech).",
                    "context_lb": "", "context_en": "Formal register check: must use Dir/Iech, never du/dech.",
                    "expected": "Wéi geet et Iech?", "choices": None, "_pool": [],
                })
            elif sid == "connectors":
                q = _exam_question(rng)
                items.append({
                    "item_id": f"{sid}:0", "skill_id": sid,
                    "label": spot["label"], "category": cat,
                    "why": _why_line(spot), "kind": "connector_prompt",
                    "prompt_en": "Answer in ONE Luxembourgish sentence and give a reason with “well” (because).",
                    "context_lb": q["lb"] if q else "Wat maacht Dir gären?",
                    "context_en": q["en"] if q else "What do you like doing?",
                    "expected": None, "target": "well", "choices": None, "_pool": [],
                })
            elif cat == "discourse":   # elaboration / responding-to-question
                q = _exam_question(rng)
                min_words = 12 if sid == "elaboration" else 8
                items.append({
                    "item_id": f"{sid}:0", "skill_id": sid,
                    "label": spot["label"], "category": cat,
                    "why": _why_line(spot), "kind": "structure_prompt",
                    "prompt_en": f"Answer this exam question with: your answer → a reason → an example. At least {min_words} words in Luxembourgish.",
                    "context_lb": q["lb"] if q else "Wat maacht Dir gären an Ärer Fräizäit?",
                    "context_en": q["en"] if q else "What do you like doing in your free time?",
                    "expected": None, "min_words": min_words, "choices": None, "_pool": [],
                })
            # Grammar skills with no recorded pair: skip rather than invent an
            # unverified exercise (the next real mistake will carry its pair).

    return items[:SESSION_MAX]


# ---- grading ------------------------------------------------------------------

def grade_item(item: dict, answer: str) -> tuple[bool | None, str]:
    """(correct, note). correct=None means “couldn't check” (never recorded).
    All rules are deterministic except picture coverage (LLM, verified-only)."""
    kind = item.get("kind")
    ans = (answer or "").strip()
    if not ans:
        return False, "Empty answer."

    intrusions = grounding.intrusions_in(ans)

    if kind in ("recall_correction", "translate_to_lb"):
        expected = item.get("expected", "")
        wrong = item.get("context_lb", "")
        # When the recorded wrong form differs from the correction ONLY by its
        # article (a gender slip like "de Wieder" -> "d'Wieder"), the article IS
        # the test — require it, otherwise any article would pass.
        article_is_the_point = (
            kind == "recall_correction" and wrong
            and _strip_articles(_norm(wrong)) == _strip_articles(_norm(expected)))
        ok = answer_matches(expected, ans,
                            allow_article_strip=not article_is_the_point)
        return ok, "" if ok else "Not quite the form we were looking for."

    if kind == "no_intrusion":
        if intrusions:
            return False, f"Still using non-Luxembourgish words: {', '.join(intrusions)}."
        if _norm(ans) == _norm(item.get("context_lb", "")):
            return False, "That's the same word — try the Luxembourgish one."
        return len(_norm(ans)) >= 2, ""

    if kind == "register_prompt":
        toks = _tokens(ans)
        informal = [t for t in INFORMAL_TOKENS if t in toks]
        formal = [t for t in FORMAL_TOKENS if t in toks]
        if informal:
            return False, f"Used informal “{informal[0]}” — the examiner needs Dir/Iech."
        if not formal:
            return False, "No formal pronoun (Dir/Iech) found."
        return True, ""

    if kind == "connector_prompt":
        toks = _tokens(ans)
        target = item.get("target", "well")
        if intrusions:
            return False, f"German/French slipped in: {', '.join(intrusions)}."
        if target not in toks:
            return False, f"Use “{target}” to give your reason."
        ok = len(_norm(ans).split()) >= 6
        return ok, "" if ok else "Make it a full sentence (6+ words)."

    if kind == "structure_prompt":
        words = _norm(ans).split()
        min_words = int(item.get("min_words", 8))
        if intrusions:
            return False, f"German/French slipped in: {', '.join(intrusions)}."
        if len(words) < min_words:
            return False, f"Too short — aim for {min_words}+ words (answer → reason → example)."
        if not any(m in _tokens(ans) or m in _norm(ans) for m in REASON_MARKERS):
            return False, "Add a reason — “well ...” or “duerfir ...” or “zum Beispill ...”."
        return True, ""

    if kind == "picture_prompt":
        if intrusions:
            return False, f"German/French slipped in: {', '.join(intrusions)}."
        if len(_norm(ans).split()) < 6:
            return False, "Say a bit more — at least two short sentences."
        # LLM coverage check — VERIFIED-ONLY: if the model is unavailable the
        # answer stays ungraded (None) and nothing is recorded or taught.
        keys = [k for k in (skills.skills_by_id().get(item["skill_id"], {})
                            .get("coverage_keys") or [])]
        pts = [p for p in item.get("_expected_points", []) if p.get("key") in keys]
        if not pts:
            return None, "Couldn't check this one — it won't be counted."
        try:
            cov = get_brain().picture_feedback(transcript=ans, expected_points=pts).get("coverage", {})
        except (BrainBusy, BrainError):
            return None, "Couldn't check this one right now — it won't be counted."
        ok = all(bool(cov.get(p["key"])) for p in pts)
        return ok, "" if ok else "You didn't quite cover that part of the picture yet."

    return None, "Unknown exercise."


def _redact(item: dict) -> dict:
    """The client view of an item: no expected answer, no grading internals."""
    return {k: v for k, v in item.items()
            if k not in ("expected", "_pool", "_expected_points", "choices")}


def _explain(item: dict) -> str:
    """The avatar's one-point correction line (You said X. In Luxembourgish, say Y.)"""
    expected = item.get("expected")
    wrong = item.get("context_lb", "")
    if expected and wrong:
        return f"You said “{wrong}”. In Luxembourgish, say “{expected}”."
    if expected:
        return f"In Luxembourgish: “{expected}”."
    return ""


# ---- session state in SessionLog.exam_state ----------------------------------

def _load(log: SessionLog) -> dict:
    return json.loads(log.exam_state) if log.exam_state else {}


def _save(log: SessionLog, state: dict) -> None:
    log.exam_state = json.dumps(state, ensure_ascii=False)


# ---- endpoints -----------------------------------------------------------------

class StartReq(BaseModel):
    limit: int = SESSION_MAX


class AttemptReq(BaseModel):
    session_id: int
    item_id: str
    answer: str = ""
    attempt: int = 1          # 1 = first try (recorded); >1 = retry (practice only)
    via_choice: bool = False  # answered through the easier multiple-choice step


class EndReq(BaseModel):
    session_id: int


@router.get("/due")
def due():
    with get_session() as s:
        return {"count": skills.due_count(s)}


@router.post("/start")
def start(req: StartReq):
    with get_session() as s:
        spots = skills.due_weak_spots(s, limit=max(SESSION_MIN, min(req.limit, 10)))
        if not spots:
            return {"session_id": None, "items": [], "message": "Nothing due — all caught up!"}
        log = SessionLog(kind="fix", mode="fix", theme="Fix my mistakes")
        s.add(log)
        s.commit()
        s.refresh(log)
        rng = random.Random(log.id)   # stable choices within the session
        items = build_items(s, spots, rng)
        state = {"items": items, "attempts": {}, "recorded_skills": []}
        _save(log, state)
        s.add(log)
        s.commit()
        return {"session_id": log.id, "items": [_redact(i) for i in items]}


@router.post("/attempt")
def attempt(req: AttemptReq):
    with get_session() as s:
        log = s.get(SessionLog, req.session_id)
        if not log or log.kind != "fix":
            raise HTTPException(404, "fix session not found")
        state = _load(log)
        item = next((i for i in state.get("items", []) if i["item_id"] == req.item_id), None)
        if item is None:
            raise HTTPException(404, "no such item in this session")

        correct, note = grade_item(item, req.answer)
        # An answer produced through the easier multiple-choice step is real
        # practice but NOT independent recall — never a healing rep.
        graded = correct is not None and not req.via_choice

        recorded = False
        if graded and req.attempt <= 1 and item["skill_id"] not in state["recorded_skills"]:
            ex0 = {"wrong": (req.answer or "")[:200], "correct_form": item.get("expected") or "",
                   "note": f"fix-session: {item['kind']}"}
            skills.record_observation(
                s, skill_id=item["skill_id"], correct=bool(correct), source="fix",
                verified=True, session_id=req.session_id,
                **({} if correct else ex0))
            state["recorded_skills"].append(item["skill_id"])
            recorded = True

        att = state["attempts"].setdefault(req.item_id, {
            "n": 0, "first_correct": None, "solved": False, "via_choice": False})
        att["n"] += 1
        if att["first_correct"] is None and correct is not None:
            att["first_correct"] = bool(correct) and not req.via_choice
        if correct:
            att["solved"] = True
            att["via_choice"] = att["via_choice"] or req.via_choice

        _save(log, state)
        s.add(log)
        s.commit()

        st = s.get(SkillState, item["skill_id"])
        resp = {
            "correct": correct,
            "note": note,
            "recorded": recorded,
            "explain": "" if correct else _explain(item),
            "expected": None if correct else item.get("expected"),
            "state": {
                "status": st.status if st else None,
                "correct_streak": st.correct_streak if st else 0,
                "next_review_at": st.next_review_at.isoformat() if st and st.next_review_at else None,
            },
        }
        # After a failed attempt offer the easier step when we have options.
        if correct is False and item.get("expected") and item.get("_pool"):
            opts = [item["expected"], *item["_pool"]]
            rng = random.Random(f"{req.session_id}:{req.item_id}")
            rng.shuffle(opts)
            resp["choices"] = opts
        return resp


@router.post("/end")
def end(req: EndReq):
    with get_session() as s:
        log = s.get(SessionLog, req.session_id)
        if not log or log.kind != "fix":
            raise HTTPException(404, "fix session not found")
        state = _load(log)
        items = state.get("items", [])
        attempts = state.get("attempts", {})

        independent, with_help, missed, unchecked = [], [], [], []
        for it in items:
            a = attempts.get(it["item_id"])
            entry = {"skill_id": it["skill_id"], "label": it["label"],
                     "expected": it.get("expected")}
            if a is None or a.get("first_correct") is None:
                unchecked.append(entry)
            elif a["first_correct"]:
                independent.append(entry)
            elif a.get("solved"):
                with_help.append(entry)
            else:
                missed.append(entry)

        improving, resolved, next_due = [], [], None
        for it in items:
            st = s.get(SkillState, it["skill_id"])
            if not st:
                continue
            if st.status == "resolved":
                resolved.append({"skill_id": it["skill_id"], "label": it["label"]})
            elif st.correct_streak >= 1:
                improving.append({"skill_id": it["skill_id"], "label": it["label"],
                                  "streak": st.correct_streak})
            if st.next_review_at and (next_due is None or st.next_review_at < next_due):
                next_due = st.next_review_at

        log.summary = (f"fix-session: {len(independent)} independent, "
                       f"{len(with_help)} with help, {len(missed)} missed")
        s.add(log)
        s.commit()
        return {
            "independent": independent, "with_help": with_help, "missed": missed,
            "unchecked": unchecked, "improving": improving, "resolved": resolved,
            "next_due": next_due.isoformat() if next_due else None,
            "due_remaining": skills.due_count(s),
        }

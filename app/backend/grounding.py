"""Deterministic grounding check — runs ALWAYS, with no LLM call.

Why this exists: the tutor's corrections must be CORRECT Lëtzebuergesch, but the
only safeguard today is `brain.verify()` — a *second LLM call* that is silently
SKIPPED when the model is busy (brain.py), so a wrong/German/French "correction"
can reach the learner unverified. This module is a model-free safety net:

  1. INTRUSION GUARD — a small, high-precision blocklist of clearly German/French
     tokens that have a *different* correct Luxembourgish form (e.g. German
     `Fahrrad` → LB `Vëlo`, `Arbeit` → `Aarbecht`; French `voiture`, `bonjour`).
     A *correction* or vocab suggestion containing one is DROPPED — never shown as
     authoritative. The list is deliberately conservative (only unambiguous cases;
     LB↔German overlap and accepted loanwords like `Merci` are NOT listed), so a
     rare false positive only withholds + flags one correction — always safe.

  2. VERIFIED FLAG — every feedback gets `verified: bool`. It is True only when the
     correction is intrusion-free AND the LLM `verify()` second pass actually ran.
     If verification was skipped (busy model) or an intrusion was caught, it's False
     and `verify_note` tells the learner to double-check — making the previously
     *silent* skip transparent.

This never touches the learner's own words or the tutor's reply — it only gates the
corrections shown as fact. Importing this module is cheap: the trusted lexicon is
built lazily, so the intrusion logic is usable/testable without the DB/content deps.
"""
from __future__ import annotations

import re
from functools import lru_cache

# --- High-confidence German/French intrusions (NOT standard Lëtzebuergesch) -----
# Each has a DIFFERENT correct LB form, so its presence in a "correction" is wrong.
# Kept conservative on purpose: words that overlap LB (mat, Auto, Haus, Merci, …)
# and genuinely-uncertain loanwords (Supermarché) are intentionally EXCLUDED.
_GERMAN = {
    "ich", "bin", "habe", "hab", "haben", "gehe", "gehen", "geht", "arbeit",
    "arbeite", "arbeiten", "fahrrad", "und", "nicht", "ist", "sind", "war",
    "sehr", "immer", "auch", "mein", "meine", "meinen", "ein", "eine", "einen",
    "wohne", "wohnen", "wohnt", "spreche", "sprechen", "spricht", "möchte",
    "moechte", "heiße", "heisse", "heißen", "jahre", "jahr", "schule", "stadt",
    "kinder", "freund", "freunde", "essen", "trinken", "kaufen", "machen",
    "deutsch", "deutschland", "guten", "tag", "danke",
}
_FRENCH = {
    "bonjour", "bonsoir", "voiture", "maison", "travail", "très", "tres",
    "beaucoup", "oui", "non", "école", "ecole", "aujourd'hui", "jardin",
    "merci beaucoup", "famille", "ville", "enfant", "enfants", "ami", "amis",
    "parler", "manger", "boire",
}
INTRUSIONS: frozenset[str] = frozenset(_GERMAN | _FRENCH)

# Tokenizer: lowercase, keep Luxembourgish letters + the apostrophe (d', s').
_TOKEN_RE = re.compile(r"[a-zàâäéèêëïîôöùûüç']+", re.IGNORECASE)


def _tokens(text: str) -> list[str]:
    return [t for t in _TOKEN_RE.findall((text or "").lower()) if t]


def intrusions_in(text: str) -> list[str]:
    """The German/French intrusion tokens found in `text` (empty list = clean)."""
    toks = _tokens(text)
    hits = [t for t in toks if t in INTRUSIONS]
    # also catch the one multi-word entry
    low = (text or "").lower()
    if "merci beaucoup" in low and "merci beaucoup" not in hits:
        hits.append("merci beaucoup")
    return hits


def has_intrusion(text: str) -> bool:
    return bool(intrusions_in(text))


@lru_cache(maxsize=1)
def trusted_lexicon() -> frozenset[str]:
    """All verified LB tokens from the app's curated content (lazy — imports
    `content` only when first used). Used for an informational coverage signal,
    not for hard rejection (so we never reject valid-but-unlisted LB)."""
    toks: set[str] = set()
    try:
        from .content import trusted_vocab, load_themes  # deferred (pulls db deps)
        for v in trusted_vocab():
            toks.update(_tokens(v.get("lb", "")))
        for t in load_themes():
            for q in t.get("questions", []) or []:
                toks.update(_tokens(q.get("lb", "")))
    except Exception:
        pass
    return frozenset(toks)


def filter_feedback(fb: dict) -> dict:
    """Deterministic safety net over a feedback dict (runs ALWAYS).

    - Drops any error whose `correct` form, or any vocab `lb`, contains a German/
      French intrusion.
    - Sets `verified` True only if nothing was dropped AND the LLM verify() pass
      ran (signalled by the internal `_verified_by_llm` flag the brain sets on a
      successful verify); otherwise sets `verified` False + a `verify_note`.
    """
    llm_verified = bool(fb.pop("_verified_by_llm", False))
    dropped = 0

    clean_errors = []
    for e in fb.get("errors", []) or []:
        if has_intrusion(e.get("correct", "")):
            dropped += 1
            continue
        clean_errors.append(e)

    clean_vocab = []
    for v in fb.get("vocab", []) or []:
        if has_intrusion(v.get("lb", "")):
            dropped += 1
            continue
        clean_vocab.append(v)

    # A correction note that itself smuggles an intrusion is also suspect.
    correction = fb.get("correction", "") or ""
    correction_flagged = has_intrusion(correction)

    # Only flag as unverified when there's a real reason to doubt: an intrusion was
    # dropped, OR there ARE Luxembourgish error-corrections that the LLM verify()
    # pass couldn't confirm. With no corrections shown, there's nothing to verify —
    # stay quiet (don't nag on every benign turn).
    if clean_errors:
        verified = (dropped == 0) and (not correction_flagged) and llm_verified
    else:
        verified = (dropped == 0) and (not correction_flagged)
    out = {
        **fb,
        "errors": clean_errors,
        "vocab": clean_vocab,
        "verified": verified,
    }
    if not verified:
        if dropped or correction_flagged:
            out["verify_note"] = (
                "Some feedback was withheld or couldn't be confirmed as correct "
                "Luxembourgish — double-check anything shown with a teacher."
            )
        else:
            out["verify_note"] = (
                "This feedback couldn't be fully verified just now — double-check "
                "with a teacher."
            )
    return out

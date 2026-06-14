"""Minimal MVP text normalisation for the Luxembourgish (Coqui VITS) TTS.

The TTS model has a *lowercase-only* vocabulary and chokes on stray punctuation,
digits and symbols. This layer makes common tutor replies safe + natural enough
to synthesise — without an over-engineered linguistic pipeline.

Scope (intentionally small):
  - lowercase
  - strip unsafe punctuation  ( ! ? : ; ( ) [ ] " etc. ) — keeps the Luxembourgish
    apostrophe ('), since elisions like d' / s' matter for pronunciation
  - numbers 0–9999 -> Luxembourgish words  (covers ages, scores, %, years)
  - €  -> "euro"      % -> "prozent"
  - z.B. / zb -> "zum beispill"      etc. -> "an esou weider"
  - simple dd/mm/yyyy dates -> "<ordinal> <month> <year-in-words>"
  - whitespace tidy

Pure-Python (only `re`); no new dependencies.
"""
from __future__ import annotations

import re

# ---------------------------------------------------------------------------
# Number words (Luxembourgish)
# ---------------------------------------------------------------------------
_ONES = ["null", "een", "zwee", "dräi", "véier", "fënnef", "sechs", "siwen", "aacht", "néng"]
_TEENS = {
    10: "zéng", 11: "eelef", 12: "zwielef", 13: "dräizéng", 14: "véierzéng",
    15: "fofzéng", 16: "siechzéng", 17: "siwwenzéng", 18: "uechtzéng", 19: "nonzéng",
}
_TENS = {
    20: "zwanzeg", 30: "drësseg", 40: "véierzeg", 50: "fofzeg",
    60: "siechzeg", 70: "siwwenzeg", 80: "aachtzeg", 90: "nonzeg",
}

# Day ordinals 1–31 (for dates). Spelled out so dates read naturally.
_ORDINALS = {
    1: "éischten", 2: "zweeten", 3: "drëtten", 4: "véierten", 5: "fënneften",
    6: "sechsten", 7: "siwenten", 8: "aachten", 9: "néngten", 10: "zéngten",
    11: "eeleften", 12: "zwieleften", 13: "dräizéngten", 14: "véierzéngten",
    15: "fofzéngten", 16: "siechzéngten", 17: "siwwenzéngten", 18: "uechtzéngten",
    19: "nonzéngten", 20: "zwanzegsten", 21: "eenanzwanzegsten", 22: "zweeanzwanzegsten",
    23: "dräianzwanzegsten", 24: "véieranzwanzegsten", 25: "fënnefanzwanzegsten",
    26: "sechsanzwanzegsten", 27: "siwenanzwanzegsten", 28: "aachtanzwanzegsten",
    29: "nénganzwanzegsten", 30: "drëssegsten", 31: "eenandrëssegsten",
}

_MONTHS = {
    1: "januar", 2: "februar", 3: "mäerz", 4: "abrëll", 5: "mee", 6: "juni",
    7: "juli", 8: "august", 9: "september", 10: "oktober", 11: "november", 12: "dezember",
}


def _cardinal(n: int) -> str:
    """Integer 0–9999 -> spaced Luxembourgish words (e.g. 32 -> 'zwee an drësseg')."""
    if n < 0:
        return _cardinal(-n)
    if n < 10:
        return _ONES[n]
    if n < 20:
        return _TEENS[n]
    if n < 100:
        ten, unit = (n // 10) * 10, n % 10
        return _TENS[ten] if unit == 0 else f"{_ONES[unit]} an {_TENS[ten]}"
    if n < 1000:
        h, rest = n // 100, n % 100
        head = "honnert" if h == 1 else f"{_ONES[h]} honnert"
        return head if rest == 0 else f"{head} {_cardinal(rest)}"
    if n < 10000:
        th, rest = n // 1000, n % 1000
        head = "dausend" if th == 1 else f"{_ONES[th]} dausend"
        return head if rest == 0 else f"{head} {_cardinal(rest)}"
    # Out of MVP range: read digit by digit so we never emit raw numerals.
    return " ".join(_ONES[int(d)] for d in str(n))


# ---------------------------------------------------------------------------
# Substitution helpers
# ---------------------------------------------------------------------------
def _num_repl(m: "re.Match") -> str:
    return _cardinal(int(m.group()))


def _date_repl(m: "re.Match") -> str:
    day, month, year = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if not (1 <= day <= 31 and 1 <= month <= 12):
        return m.group(0)  # not a real date — leave digits for the number pass
    return f"{_ORDINALS[day]} {_MONTHS[month]} {_cardinal(year)}"


# Order matters: dates before generic numbers; abbreviations/symbols before
# punctuation stripping (they contain '.', '€', '%').
_DATE_RE = re.compile(r"\b(\d{1,2})/(\d{1,2})/(\d{4})\b")
_NUM_RE = re.compile(r"\b\d+\b")
_UNSAFE_RE = re.compile(r'[!?:;()\[\]"“”„«»…]')        # dropped outright (NOT the apostrophe)
_DROP_RE = re.compile(r"[./\\,]")                       # periods/commas/slashes -> space
_WS_RE = re.compile(r"\s+")


def normalize_for_tts(text: str) -> str:
    """Clean + expand `text` into safe lowercase input for the Luxembourgish TTS."""
    if not text:
        return ""
    s = text.lower()

    # 6. Abbreviations (before we strip '.')
    s = re.sub(r"\bz\.b\.?", "zum beispill", s)   # z.B. / z.b
    s = re.sub(r"\bzb\b", "zum beispill", s)       # zb
    s = re.sub(r"\betc\.?", "an esou weider", s)   # etc. / etc

    # 4./5. Symbols -> words (spaced so they never glue onto the number)
    s = s.replace("€", " euro ").replace("%", " prozent ")

    # nice-to-have: simple dd/mm/yyyy dates (before the generic number pass)
    s = _DATE_RE.sub(_date_repl, s)

    # 3. Remaining numbers -> Luxembourgish words
    s = _NUM_RE.sub(_num_repl, s)

    # 2. Punctuation: hyphen/curly-apostrophe normalise, then strip the unsafe set.
    s = s.replace("-", " ")
    s = s.replace("’", "'").replace("‘", "'")
    s = _UNSAFE_RE.sub(" ", s)
    s = _DROP_RE.sub(" ", s)

    # 1./7./8. lowercase already done; tidy whitespace.
    return _WS_RE.sub(" ", s).strip()


def normalize_for_fish(text: str) -> str:
    """Light prep for the fish-speech (OpenAudio S1-mini) voice.

    Unlike normalize_for_tts this KEEPS punctuation: the model was trained on
    punctuated lowercase LOD transcripts and uses it for prosody. We only
    lowercase, expand abbreviations/symbols/dates/numbers into Luxembourgish
    words, and tidy whitespace.
    """
    if not text:
        return ""
    s = text.lower()
    s = re.sub(r"\bz\.b\.?", "zum beispill", s)
    s = re.sub(r"\bzb\b", "zum beispill", s)
    s = re.sub(r"\betc\.?", "an esou weider", s)
    s = s.replace("€", " euro ").replace("%", " prozent ")
    s = _DATE_RE.sub(_date_repl, s)
    s = _NUM_RE.sub(_num_repl, s)
    s = s.replace("’", "'").replace("‘", "'")
    return _WS_RE.sub(" ", s).strip()


# ---------------------------------------------------------------------------
# Simple self-test:  python3 app/backend/tts_normalize.py
# ---------------------------------------------------------------------------
_CASES = [
    ("Moien! Ech sinn 32 Joer al.", "moien ech sinn zwee an drësseg joer al"),
    ("Ech bezuelen 25€ pro Mount.", "ech bezuelen fënnef an zwanzeg euro pro mount"),
    ("Ech hunn 80% verstanen.", "ech hunn aachtzeg prozent verstanen"),
    ("z.B. ech schaffen zu Lëtzebuerg.", "zum beispill ech schaffen zu lëtzebuerg"),
    ("Ech sinn 12 Joer al.", "ech sinn zwielef joer al"),
    ("Mäi Rendez-vous ass den 12/06/2026.",
     "mäi rendez vous ass den zwieleften juni zwee dausend sechs an zwanzeg"),
]

if __name__ == "__main__":
    ok = True
    for src, want in _CASES:
        got = normalize_for_tts(src)
        flag = "✓" if got == want else "✗"
        if got != want:
            ok = False
        print(f"{flag} {src!r}\n    -> {got!r}")
        if got != want:
            print(f"    expected {want!r}")
    print("\nALL PASS" if ok else "\nFAILURES ABOVE")
    raise SystemExit(0 if ok else 1)

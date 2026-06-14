"""Deterministic tests for the model-free grounding net. Run: python3 test/test_grounding.py
Loads grounding.py standalone (no DB/content deps needed for the intrusion logic)."""
import importlib.util
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("grounding", os.path.join(ROOT, "app/backend/grounding.py"))
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)

_fails = 0


def check(name, cond):
    global _fails
    print(("ok   " if cond else "FAIL ") + name)
    if not cond:
        _fails += 1


# --- intrusion detection ---------------------------------------------------
check("clean Luxembourgish has no intrusion",
      g.intrusions_in("Ech ginn op d'Aarbecht mam Vëlo") == [])
check("German intrusions caught",
      {"ich", "gehe", "arbeit", "fahrrad"}.issubset(set(g.intrusions_in("Ich gehe zur Arbeit mit dem Fahrrad"))))
check("French 'voiture' caught", "voiture" in g.intrusions_in("Ech hunn eng voiture"))
check("accepted loanword 'Merci' NOT flagged", g.intrusions_in("Merci villmools") == [])
check("uncertain 'Supermarché' NOT hard-flagged",
      "supermarché" not in g.intrusions_in("Ech ginn an de Supermarché"))
check("LB 'mat' (overlaps German 'mit') NOT flagged", g.intrusions_in("mat menger Famill") == [])

# --- filter_feedback -------------------------------------------------------
fb = {"correction": "", "vocab": [],
      "errors": [{"wrong": "x", "correct": "Fahrrad", "note": ""},
                 {"wrong": "y", "correct": "Vëlo", "note": ""}],
      "_verified_by_llm": True}
out = g.filter_feedback(fb)
check("German 'correct' dropped, valid kept", [e["correct"] for e in out["errors"]] == ["Vëlo"])
check("something dropped → verified False + note", out["verified"] is False and "verify_note" in out)

fb2 = {"correction": "Use 'Vëlo'.", "vocab": [{"lb": "d'Aarbecht", "en": "work"}],
       "errors": [{"wrong": "x", "correct": "Vëlo", "note": ""}], "_verified_by_llm": True}
out2 = g.filter_feedback(fb2)
check("clean + LLM-verified → verified True", out2["verified"] is True and "verify_note" not in out2)

fb3 = {"correction": "Use 'Vëlo'.", "vocab": [],
       "errors": [{"wrong": "x", "correct": "Vëlo", "note": ""}]}  # verify() skipped (busy)
out3 = g.filter_feedback(fb3)
check("LB corrections present but verify SKIPPED → verified False (honest)", out3["verified"] is False)

# No corrections at all → stay quiet (verified True, no nag).
out4 = g.filter_feedback({"correction": "", "vocab": [{"lb": "mat", "en": "with"}], "errors": []})
check("no error-corrections → verified True (no noise)", out4["verified"] is True and "verify_note" not in out4)

print("\n" + ("ALL GROUNDING TESTS PASS" if _fails == 0 else f"{_fails} FAILURE(S)"))
raise SystemExit(1 if _fails else 0)

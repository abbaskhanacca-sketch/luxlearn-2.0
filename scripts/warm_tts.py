"""Pre-warm the fish-speech TTS cache over the app's static phrase inventory.

Collects every Luxembourgish string (keys: lb / example_lb) from the backend's
exam/tutor question bank (app/data/themes.json) and the frontend exam topics
(src/data/examTopics.json), then renders each through app.backend.speech.speak()
— the production path — so the cache keys match exactly what the app will
request later. Already-cached phrases are skipped automatically (cache hit).

Requires the fish worker to be up (app/tts_worker/start.sh). Run from project
root with the backend venv:

    poc/.venv/bin/python scripts/warm_tts.py
"""

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.backend import config  # noqa: E402
from app.backend.speech import fish_worker_up, speak  # noqa: E402

LB_KEYS = {"lb", "example_lb"}
SOURCES = [
    ROOT / "app/data/themes.json",
    ROOT / "src/data/examTopics.json",
]


def collect(node, out: set) -> None:
    """Recursively gather values of lb-ish keys from arbitrary JSON shapes."""
    if isinstance(node, dict):
        for k, v in node.items():
            if k in LB_KEYS and isinstance(v, str) and v.strip():
                out.add(v.strip())
            else:
                collect(v, out)
    elif isinstance(node, list):
        for item in node:
            collect(item, out)


def main() -> int:
    if config.TTS_PROVIDER != "fish":
        print(f"TTS_PROVIDER={config.TTS_PROVIDER!r} — warming only makes sense for fish. Abort.")
        return 1
    if not fish_worker_up():
        print("fish worker is not reachable — start it first: app/tts_worker/start.sh")
        return 1

    phrases: set[str] = set()
    for src in SOURCES:
        if src.exists():
            collect(json.loads(src.read_text()), phrases)
            print(f"[warm] {src.name}: running total {len(phrases)} unique lb phrases")

    todo = sorted(phrases, key=len)  # short ones first = quick early wins
    rendered = cached = failed = 0
    t_start = time.time()
    for i, phrase in enumerate(todo, 1):
        t0 = time.time()
        try:
            speak(phrase)
        except Exception as e:
            failed += 1
            print(f"[warm] {i}/{len(todo)} FAILED ({e}) {phrase[:50]!r}", flush=True)
            continue
        dt = time.time() - t0
        if dt < 0.25:
            cached += 1
        else:
            rendered += 1
            print(f"[warm] {i}/{len(todo)} rendered {dt:.1f}s  {phrase[:60]!r}", flush=True)
    print(
        f"[warm] DONE in {(time.time()-t_start)/60:.1f}min — "
        f"rendered={rendered} already-cached={cached} failed={failed} total={len(todo)}",
        flush=True,
    )
    return 0 if failed == 0 else 2


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python
"""Generate the "sung" clips for the singing-flashcards pilot.

Pipeline per card (src/data/singingCards.json):
  1. Fetch the SPOKEN sentence from the local backend /api/tts (fish-speech —
     the natural-prosody Luxembourgish voice; results are cached server-side).
  2. Slice the audio at onset boundaries (librosa) — roughly syllables/words.
  3. Pitch-shift each slice onto a small repeating melody (two fixed melodies,
     alternating per card) within ±5 semitones, so the words stay intelligible
     (brief: pronunciation first, melody second; no backing music).
  4. Gentle time-stretch (1.12× slower), soft fades, normalize, write
     public/songs/<id>.wav (and dist/songs/ if a build exists).

The result is a simple sing-song chant, NOT music production — by design.
All clips are pilot assets pending native review; the app falls back to the
normal spoken audio whenever a clip is missing, so failures here are safe.

Run with the backend venv (has librosa + soundfile):
  poc/.venv/bin/python scripts/make_songs.py            # all cards
  poc/.venv/bin/python scripts/make_songs.py sing-bus   # one card
  FORCE=1 ... to regenerate existing files.
"""
import json
import os
import shutil
import sys
import urllib.request
from pathlib import Path

import numpy as np
import librosa
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "src" / "data" / "singingCards.json"
OUT = ROOT / "public" / "songs"
DIST = ROOT / "dist" / "songs"
TTS_URL = os.environ.get("LUXLEARN_TTS", "http://localhost:8010/api/tts")

# Two fixed pentatonic-ish phrases (semitone offsets), kept within ±5 so the
# vowels never turn into chipmunk territory. Alternated per card so songs
# don't all blur together but stay consistent (brief: few simple melodies).
MELODIES = [
    [0, 2, 4, 2, 0, -3, 0, 4],
    [0, 4, 2, 5, 4, 2, 0, -1],
]
STRETCH = 1.12          # 12% slower than speech — singable, not draggy
MIN_SEG = 0.09          # ignore micro-segments (seconds)


def fetch_tts(text: str) -> tuple[np.ndarray, int]:
    body = json.dumps({"text": text}).encode()
    req = urllib.request.Request(TTS_URL, data=body,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        wav_bytes = r.read()
    tmp = OUT / "_tmp_tts.wav"
    tmp.write_bytes(wav_bytes)
    y, sr = librosa.load(tmp, sr=None, mono=True)
    tmp.unlink(missing_ok=True)
    return y, sr


def segment_bounds(y: np.ndarray, sr: int) -> list[tuple[int, int]]:
    """Onset-based slices (~syllables). Falls back to 6 equal slices."""
    onsets = librosa.onset.onset_detect(y=y, sr=sr, units="samples",
                                        backtrack=True)
    bounds = [0, *[int(o) for o in onsets], len(y)]
    bounds = sorted(set(b for b in bounds if 0 <= b <= len(y)))
    segs = [(a, b) for a, b in zip(bounds, bounds[1:])
            if (b - a) / sr >= MIN_SEG]
    if len(segs) < 3:
        step = len(y) // 6 or len(y)
        segs = [(i, min(i + step, len(y))) for i in range(0, len(y), step)]
    return segs


def sing(y: np.ndarray, sr: int, melody: list[int]) -> np.ndarray:
    segs = segment_bounds(y, sr)
    out = []
    for i, (a, b) in enumerate(segs):
        seg = y[a:b]
        step = melody[i % len(melody)]
        if step:
            seg = librosa.effects.pitch_shift(seg, sr=sr, n_steps=step)
        # short crossfade-friendly edge fades to avoid clicks between slices
        n = min(len(seg), int(sr * 0.008))
        if n > 0:
            seg[:n] *= np.linspace(0, 1, n)
            seg[-n:] *= np.linspace(1, 0, n)
        out.append(seg)
    full = np.concatenate(out) if out else y
    full = librosa.effects.time_stretch(full, rate=1.0 / STRETCH)
    # Repeat the chant so the clip lands in the brief's 4-8s window (an
    # earworm needs at least two passes; learners sing along on the repeat).
    dur = len(full) / sr
    repeats = 1 if dur > 4 else (2 if dur > 2.2 else 3)
    gap = np.zeros(int(sr * 0.45), dtype=full.dtype)
    full = np.concatenate(([full] + [np.concatenate([gap, full])] * (repeats - 1)))
    peak = np.max(np.abs(full)) or 1.0
    return (full / peak * 0.9).astype(np.float32)


def main():
    only = set(sys.argv[1:])
    force = os.environ.get("FORCE") == "1"
    pack = json.loads(PACK.read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)

    ok, skipped, failed = 0, 0, []
    for i, card in enumerate(pack["cards"]):
        cid = card["id"]
        if only and cid not in only:
            continue
        dest = OUT / f"{cid}.wav"
        if dest.exists() and not force:
            skipped += 1
            continue
        try:
            y, sr = fetch_tts(card["sentence_lb"])
            song = sing(y, sr, MELODIES[i % len(MELODIES)])
            dur = len(song) / sr
            sf.write(dest, song, sr, subtype="PCM_16")
            print(f"ok   {cid:18s} {dur:4.1f}s  «{card['sentence_lb']}»")
            ok += 1
        except Exception as e:
            failed.append(cid)
            print(f"FAIL {cid}: {e}")

    # keep an existing build in sync so the served app sees the clips
    if DIST.parent.exists():
        DIST.mkdir(parents=True, exist_ok=True)
        for f in OUT.glob("*.wav"):
            shutil.copy2(f, DIST / f.name)

    print(f"\n{ok} generated, {skipped} already present, {len(failed)} failed")
    if failed:
        print("failed:", ", ".join(failed))
        sys.exit(1)


if __name__ == "__main__":
    main()

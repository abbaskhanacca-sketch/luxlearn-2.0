# Phase 0 — Speech POC results

**Verdict: GO.** The fully-free, fully-local Luxembourgish speech loop runs end-to-end
on the Mac (Apple M4 Max, 36 GB), on the **MPS GPU**.

## What was validated
- **TTS (voice):** `denZLS/luxembourgish-male-vits-tts` — clear, native Luxembourgish,
  22.05 kHz mono. Sample: `zls_sample.wav`.
- **ASR (hearing):** `unilux/whisper-medium-v1-luxembourgish` — on the TTS→ASR
  round-trip it got 10/11 words (only *Wéi*→*déi*). Real human-voice test still pending
  (run `record.py`).
- **Latency (warm, models kept in RAM):** TTS ~0.5 s · ASR ~2.6 s · model load 4.4 s
  once at startup. Full turn (ASR + brain + TTS) ≈ 4–5 s — fine for push-to-talk.

## Non-obvious gotchas (locked into requirements.txt — keep these)
1. **System Python 3.14 is too new** for the ML stack → use the isolated `poc/.venv`
   (Python **3.12**).
2. **The ZLS voice is a Coqui-TTS checkpoint, NOT a Hugging Face model** — load via
   `TTS.utils.synthesizer.Synthesizer` with its `config.json` + `checkpoint_53442.pth`.
   The `transformers` `pipeline("text-to-speech")` does **not** work on it.
3. **`facebook/mms-tts-ltz` does not exist** — MMS has no Luxembourgish voice, so it is
   NOT a viable fallback. ZLS is the primary voice.
4. **`transformers` must be `>=4.57,<5`** (we use 4.57.6). The 5.x line removed
   `isin_mps_friendly`, which coqui-tts still imports → hard crash. Whisper works fine
   on 4.57.
5. **coqui-tts needs `torchaudio` + `torchcodec`** (torch ≥2.9 requires torchcodec for
   audio IO). Both installed; `ffmpeg` already present.
6. **ZLS vocab is lowercase-only** — `.lower()` the text before synthesis or capitals
   get silently dropped.
7. Whisper call uses `generate_kwargs={"language":"lb","task":"transcribe"}`.

## Files
- `speak_zls.py` — text → Luxembourgish wav (the working TTS path)
- `transcribe.py` — wav → text (ASR)
- `record.py` — record your own voice → transcribe (run in YOUR terminal for mic perms)
- `bench.py` — latency benchmark
- `requirements.txt` — exact frozen working versions (98 pkgs)

## Open item before Phase 1 sign-off
Run `poc/.venv/bin/python poc/record.py` in your own Terminal and speak a Luxembourgish
sentence — confirms the ASR copes with your accent (the one thing the synthetic test
can't prove).

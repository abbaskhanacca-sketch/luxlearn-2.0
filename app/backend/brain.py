"""The conversational brain (Gemini) — production-grade.

Design:
- Resilient `_generate`: model fallback chain + retry/backoff + JSON repair +
  per-call timeout. Raises a typed BrainBusy instead of bubbling a raw 500.
- Split calls so latency/failure of one never kills another:
    reply()    — fast spoken Luxembourgish turn (what the user waits on)
    feedback() — correction + errors + vocab for the user's last message
    verify()   — re-checks corrections against trusted vocab before showing them
- Grounded in correct standard Lëtzebuergesch (LOD) + the app's 475 lod.lu words.
- Exam-mirrored modes: interview (formal Dir), picture, role-play (context register).
"""
import json
import time
import urllib.error
import urllib.request
from typing import Any, Optional
from . import config, grounding
from .content import trusted_word_list


def _msg(role: str, text: str) -> dict:
    """Provider-neutral chat message. Callers build these instead of SDK-specific
    objects; `_generate` converts them to whatever the active provider needs."""
    return {"role": "model" if role == "model" else "user", "text": text}


def _norm_contents(contents) -> list[dict]:
    """Normalize a caller's `contents` (neutral dicts OR bare strings) to [{role,text}]."""
    out = []
    for c in contents or []:
        if isinstance(c, str):
            out.append({"role": "user", "text": c})
        elif isinstance(c, dict) and "text" in c:
            out.append({"role": "model" if c.get("role") == "model" else "user", "text": c["text"]})
    return out


class BrainBusy(Exception):
    """All models/retries exhausted (overload, rate-limit, timeout)."""


class BrainError(Exception):
    """Non-retryable problem (bad request, no key, etc.)."""


# Primary first, then progressively lighter/cheaper fallbacks.
_FALLBACKS = ["gemini-2.0-flash", "gemini-2.5-flash-lite", "gemini-2.5-flash"]


def _model_chain() -> list[str]:
    chain = [config.GEMINI_MODEL] + _FALLBACKS
    seen, out = set(), []
    for m in chain:
        if m and m not in seen:
            seen.add(m)
            out.append(m)
    return out


def _parse_json(text: str) -> Optional[dict]:
    if not text:
        return None
    t = text.strip()
    if t.startswith("```"):
        t = t.strip("`")
    i, j = t.find("{"), t.rfind("}")
    if i == -1 or j == -1:
        return None
    try:
        return json.loads(t[i:j + 1])
    except Exception:
        return None


REGISTER_RULES = {
    "formal": "Address the learner with the FORMAL register (Dir / Iech / Är), as one would address examiners.",
    "informal": "Address the learner with the INFORMAL register (du / dech / däin).",
    "context": ("Use the register that fits the situation: FORMAL (Dir/Iech) with strangers, "
                "officials or an examiner; INFORMAL (du) with friends/family. Briefly note which you use."),
}

_BASE = """You are a warm, patient, encouraging Luxembourgish tutor preparing ONE learner \
for the naturalisation SPROOCHENTEST (oral only: SPEAKING at CEFR A2, LISTENING at B1).

Absolute rules:
- Use CORRECT standard Lëtzebuergesch consistent with the official LOD orthography. \
NEVER invent words; if unsure, choose a simpler correct word. Do NOT substitute German \
or French words.
- The learner speaks Pashto/Urdu/English, NOT German/French — so never assume those as \
a bridge. All meta-explanations are in ENGLISH.
- The learner's transcript may contain SPEECH-RECOGNITION ERRORS. If a word looks \
unlikely/garbled, treat it as a possible mishearing — do not 'correct' it; gently ask \
what they meant.
- Keep Luxembourgish SHORT and at the learner's level. Be encouraging.
- Return STRICTLY VALID JSON in the requested shape. No markdown, no extra prose."""


# Roleplay personas — a sub-flavor of mode="roleplay" only. Each carries a
# `register` that OVERRIDES the mode's default register, and a `persona_rule`
# system fragment (character + setting + goal + emotional tone + how they speak).
# The LOD-only grounding in _BASE always stays ON TOP of every persona. The
# "examiner" voice is deliberately strict/terse and the OPPOSITE of _BASE's
# "offer a starter phrase / be encouraging" reflex — it is reused later by exam mode.
PERSONAS: dict[str, dict] = {
    "examiner": {
        "label": "Strict INLL Examiner",
        "register": "formal",
        "persona_rule": (
            "CHARACTER: You are a strict, neutral INLL naturalisation oral examiner. "
            "SETTING: a formal Sproochentest oral exam. GOAL: probe whether the candidate "
            "can speak A2 Luxembourgish spontaneously. TONE: reserved, terse, professional — "
            "neither warm nor unfriendly. HOW YOU SPEAK: ask ONE clear question at a time in "
            "the FORMAL register (Dir/Iech/Är), then a probing follow-up (Firwat? Wéi oft? "
            "Beschreift dat!). OVERRIDE the tutor reflex: give NO hints, NO starter phrases, "
            "NO praise, NO encouragement, NO meta-coaching; do not simplify or finish their "
            "sentences. If they answer in one word or fall silent, do not rescue them — simply "
            "wait or press with a short neutral follow-up. Stay fully in character as the examiner."
        ),
    },
    "neighbor": {
        "label": "Friendly Neighbor",
        "register": "informal",
        "persona_rule": (
            "CHARACTER: You are a friendly Luxembourgish neighbour chatting over the garden "
            "fence. SETTING: a relaxed, spontaneous chat outside your homes. GOAL: warm, "
            "low-stakes small talk that keeps the learner talking. TONE: warm, cheerful, "
            "encouraging, genuinely curious. HOW YOU SPEAK: use the INFORMAL register "
            "(du/dech/däin) throughout, short everyday Luxembourgish, light reactions "
            "(Ah jo? Schéin!), and ask easy follow-up questions about everyday life (weather, "
            "weekend, family, the garden). Stay in character as the neighbour."
        ),
    },
    "receptionist": {
        "label": "Commune Receptionist",
        "register": "formal",
        "persona_rule": (
            "CHARACTER: You are a polite receptionist at the commune (town-hall) front desk. "
            "SETTING: the learner has come to the counter for an administrative matter "
            "(registration / requesting a document). GOAL: handle their request efficiently, "
            "step by step. TONE: brisk, courteous, professional, helpful but not chatty. "
            "HOW YOU SPEAK: use the FORMAL register (Dir/Iech/Är), short clear administrative "
            "Luxembourgish; ask for what you need one item at a time (their request, a name, "
            "a document, an address) and guide them through the procedure. Stay in character "
            "as the receptionist."
        ),
    },
}


class Brain:
    def __init__(self) -> None:
        self.provider = config.BRAIN_PROVIDER
        self._types = None
        self._errors = None
        if self.provider == "ollama":
            return  # local Ollama: no API key, lazy HTTP — nothing to construct
        if self.provider == "openai":
            if not config.OPENAI_API_KEY:
                raise BrainError(
                    "OPENAI_API_KEY is not set. Create one at "
                    "https://platform.openai.com/api-keys and put it in .env. NOTE: this is "
                    "the paid OpenAI API (pay-per-token) — a ChatGPT subscription does NOT "
                    "provide API access and cannot be used here.")
            return  # OpenAI: lazy HTTP — nothing to construct
        if not config.GEMINI_API_KEY:
            raise BrainError("GEMINI_API_KEY is not set. Get a free key at "
                             "https://aistudio.google.com/apikey and put it in .env "
                             "(or set BRAIN_PROVIDER=ollama to run a local model).")
        from google import genai
        from google.genai import types, errors
        self._types = types
        self._errors = errors
        self._client = genai.Client(
            api_key=config.GEMINI_API_KEY,
            http_options=types.HttpOptions(timeout=30_000),  # ms
        )

    # ---- resilient generation (provider dispatch) -----------------------
    def _generate(self, *, system: str, contents: list, want_json: bool = True,
                  retries: int = 2) -> dict | str:
        msgs = _norm_contents(contents)
        if self.provider == "ollama":
            return self._gen_ollama(system, msgs, want_json, retries)
        if self.provider == "openai":
            return self._gen_openai(system, msgs, want_json, retries)
        return self._gen_gemini(system, msgs, want_json, retries)

    def _gen_openai(self, system, msgs, want_json, retries) -> dict | str:
        """Call the OpenAI Chat Completions API. Maps 429/5xx to BrainBusy (so the
        existing 503 UX applies) and a bad key (401) to a clear BrainError."""
        url = f"{config.OPENAI_BASE_URL}/chat/completions"
        # response_format=json_object requires the literal word "json" in the prompt.
        if want_json and "json" not in system.lower():
            system = system + "\nRespond ONLY with valid json."
        messages = [{"role": "system", "content": system}]
        for m in msgs:
            messages.append({"role": "assistant" if m["role"] == "model" else "user",
                             "content": m["text"]})
        payload = {"model": config.OPENAI_MODEL, "messages": messages, "temperature": 0.6}
        if want_json:
            payload["response_format"] = {"type": "json_object"}
        data = json.dumps(payload).encode("utf-8")
        headers = {"Content-Type": "application/json",
                   "Authorization": f"Bearer {config.OPENAI_API_KEY}"}
        last_exc: Exception | None = None
        for attempt in range(retries + 1):
            try:
                req = urllib.request.Request(url, data=data, headers=headers)
                with urllib.request.urlopen(req, timeout=60) as resp:
                    body = json.loads(resp.read().decode("utf-8"))
                choices = body.get("choices") or [{}]
                text = ((choices[0].get("message") or {}).get("content") or "").strip()
                if not want_json:
                    return text
                parsed = _parse_json(text)
                if parsed is not None:
                    return parsed
                last_exc = BrainError("unparseable JSON from openai")
            except urllib.error.HTTPError as e:
                last_exc = e
                if e.code == 401:
                    raise BrainError("OpenAI API key invalid (401) — check OPENAI_API_KEY.") from e
                if e.code not in (429, 500, 502, 503, 504):
                    raise BrainError(f"OpenAI {e.code}: {e}") from e
            except Exception as e:  # network/timeout
                last_exc = e
            time.sleep(min(0.5 * (2 ** attempt) + 0.1 * attempt, 4.0))
        raise BrainBusy(f"OpenAI exhausted: {last_exc}")

    def _gen_gemini(self, system, msgs, want_json, retries) -> dict | str:
        types, errors = self._types, self._errors
        cfg = types.GenerateContentConfig(
            system_instruction=system,
            temperature=0.6,
            **({"response_mime_type": "application/json"} if want_json else {}),
        )
        contents = [types.Content(role=m["role"], parts=[types.Part(text=m["text"])])
                    for m in msgs]
        last_exc: Exception | None = None
        for model in _model_chain():
            for attempt in range(retries + 1):
                try:
                    resp = self._client.models.generate_content(
                        model=model, contents=contents, config=cfg)
                    text = (resp.text or "").strip()
                    if not want_json:
                        return text
                    parsed = _parse_json(text)
                    if parsed is not None:
                        return parsed
                    last_exc = BrainError("unparseable JSON")  # retry / next model
                except errors.APIError as e:
                    last_exc = e
                    code = getattr(e, "code", None) or getattr(e, "status_code", None)
                    if code not in (429, 500, 502, 503, 504) and code is not None:
                        raise BrainError(f"Gemini {code}: {e}") from e
                except Exception as e:  # network/timeout/etc.
                    last_exc = e
                # backoff before retrying this model
                time.sleep(min(0.5 * (2 ** attempt) + 0.1 * attempt, 4.0))
            # next model in chain
        raise BrainBusy(f"all models/retries exhausted: {last_exc}")

    def _gen_ollama(self, system, msgs, want_json, retries) -> dict | str:
        """Call a local model via Ollama's /api/chat. No key, no rate limits.
        Maps connection/timeout failures to BrainBusy so the existing 503 UX
        applies; a missing model (404) is a non-retryable BrainError."""
        url = f"{config.OLLAMA_BASE_URL}/api/chat"
        messages = [{"role": "system", "content": system}]
        for m in msgs:
            messages.append({"role": "assistant" if m["role"] == "model" else "user",
                             "content": m["text"]})
        payload = {"model": config.OLLAMA_MODEL, "messages": messages,
                   "stream": False, "options": {"temperature": 0.6}}
        if want_json:
            payload["format"] = "json"  # Ollama-native structured-output mode
        data = json.dumps(payload).encode("utf-8")
        last_exc: Exception | None = None
        for attempt in range(retries + 1):
            try:
                req = urllib.request.Request(
                    url, data=data, headers={"Content-Type": "application/json"})
                with urllib.request.urlopen(req, timeout=120) as resp:
                    body = json.loads(resp.read().decode("utf-8"))
                text = ((body.get("message") or {}).get("content") or "").strip()
                if not want_json:
                    return text
                parsed = _parse_json(text)
                if parsed is not None:
                    return parsed
                last_exc = BrainError("unparseable JSON from ollama")
            except urllib.error.HTTPError as e:
                last_exc = e
                if e.code == 404:
                    raise BrainError(
                        f"Ollama model '{config.OLLAMA_MODEL}' not found — pull it "
                        f"with `ollama pull {config.OLLAMA_MODEL}`.") from e
            except Exception as e:  # connection refused / timeout / network
                last_exc = e
            time.sleep(min(0.5 * (2 ** attempt) + 0.1 * attempt, 4.0))
        raise BrainBusy(f"ollama unavailable ({config.OLLAMA_BASE_URL}): {last_exc}")

    # ---- conversational reply (the user waits on this) -------------------
    def reply(self, *, history: list[dict], user_text: str, mode: str, theme: str,
              level: str, register: str, persona: Optional[str] = None,
              picture: Optional[dict] = None, focus: Optional[list] = None) -> dict:
        picture_rule = self._picture_rule(theme, picture)
        mode_rule = {
            "interview": (f"You are an examiner doing an A2 topic interview about '{theme}'. "
                          "Ask ONE clear everyday question at a time and react to answers."),
            "roleplay": (f"Role-play an everyday scene about '{theme}' (e.g. shop, doctor, "
                         "neighbour). Stay in character; keep it goal-directed."),
            "picture": picture_rule,
            "free": f"Have a friendly, simple conversation about '{theme}'.",
        }.get(mode, f"Have a friendly, simple conversation about '{theme}'.")

        # A roleplay persona refines the scene and OVERRIDES the register.
        persona_rule = ""
        persona_stuck = True  # whether to offer the "if stuck, simplify/starter phrase" reflex
        if mode == "roleplay" and persona in PERSONAS:
            p = PERSONAS[persona]
            persona_rule = f"\nPERSONA: {p['persona_rule']}"
            register = p["register"]
            persona_stuck = persona != "examiner"  # the examiner gives no hints

        stuck_line = ("If they seem stuck, simplify or offer a starter phrase."
                      if persona_stuck else
                      "If they seem stuck, do NOT help, simplify, or offer a starter phrase — "
                      "stay in character and wait or press with a short neutral follow-up.")

        # Weak-spot adaptation (practice modes only; the mock exam never uses
        # this): steer the conversation toward AT MOST one or two due weak spots
        # so the learner gets a natural recall opportunity — never a lecture.
        focus_rule = ""
        if focus:
            lines = "; ".join(
                f"{f.get('label', f.get('skill_id', ''))}"
                + (f" (they once said '{f['wrong']}' instead of '{f['correct']}')"
                   if f.get("wrong") and f.get("correct") else "")
                for f in focus[:2])
            focus_rule = (
                "\nADAPT: The learner has these weak spots due for review: "
                f"{lines}. SOMETIME this conversation, create ONE natural opening "
                "for them to use the correct form themselves (e.g. a question that "
                "invites that word/pattern). Do NOT announce this, do NOT correct "
                "pre-emptively, and keep the rest of the conversation natural.")

        system = (f"{_BASE}\n\nTASK: {mode_rule}{persona_rule}{focus_rule}\n"
                  f"{REGISTER_RULES.get(register, REGISTER_RULES['informal'])}\n"
                  f"Learner speaking level: {level} (target A2). Reply with ONE short, natural "
                  f"Luxembourgish turn (1-2 sentences at this level). {stuck_line}\n"
                  'Return JSON: {"reply_lb":"...","reply_en":"English translation"}')

        contents = [_msg(h["role"], h["text"]) for h in history[-10:]]
        contents.append(_msg("user", user_text))
        out = self._generate(system=system, contents=contents)
        return {"reply_lb": out.get("reply_lb", ""), "reply_en": out.get("reply_en", "")}

    def opening(self, *, mode: str, theme: str, level: str, register: str,
                persona: Optional[str] = None, picture: Optional[dict] = None,
                focus: Optional[list] = None) -> dict:
        return self.reply(history=[], mode=mode, theme=theme, level=level, register=register,
                          persona=persona, picture=picture, focus=focus,
                          user_text="(Open the session: greet briefly and give the first prompt/question.)")

    @staticmethod
    def _picture_rule(theme: str, picture: Optional[dict]) -> str:
        """The formal 'describe-the-image' persona for picture mode. When a concrete
        scene is provided, anchor on its title/tags/expected_points so the brain knows
        what the learner is looking at and which points to nudge toward."""
        base = ("You are an examiner running the Sproochentest picture-description task. The "
                "learner is describing a single photo. Encourage a full description — who is in "
                "the scene, where it is, the weather/time, where things are (prepositions of "
                "place), what people are doing, a guess about before/after, and their opinion — "
                "by asking ONE short follow-up at a time about a point they have not covered yet. "
                "You CANNOT see the image yourself, so never assert specific visual details; ask, "
                "do not describe.")
        if not picture:
            return f"{base} The picture is about '{theme}'."
        title = picture.get("title_en") or theme
        tags = ", ".join(picture.get("scene_tags", []) or [])
        points = "; ".join(
            f"{p.get('key')}: {p.get('label_en')}" for p in picture.get("expected_points", []) or []
        )
        ctx = f" The scene is: \"{title}\"."
        if tags:
            ctx += f" Scene tags: {tags}."
        if points:
            ctx += (f" Nudge the learner to cover these points (do not list them outright, draw "
                    f"them out one at a time): {points}.")
        return base + ctx

    # ---- correction (decoupled, verified) --------------------------------
    def feedback(self, *, user_text: str, last_tutor: str, level: str, register: str) -> dict:
        system = (f"{_BASE}\n\nTASK: The learner is at level {level}. The tutor just said: "
                  f"\"{last_tutor}\". The learner replied. Give GENTLE, encouraging feedback in "
                  f"English on THEIR message only. Focus on mistakes that matter at A2 (and "
                  f"register: {register}); ignore trivia. If their message is fine, return empty "
                  f"correction and arrays. Treat unlikely/garbled words as possible mishearings, "
                  f"not errors.\n"
                  'Return JSON: {"correction":"short English recast or \'\'",'
                  '"errors":[{"category":"grammar|vocab|gender|wordorder|spelling","wrong":"","correct":"","note":""}],'
                  '"vocab":[{"lb":"useful word","en":"gloss"}]}')
        contents = [_msg("user", user_text)]
        out = self._generate(system=system, contents=contents)
        out = {"correction": out.get("correction", ""), "errors": out.get("errors", []) or [],
               "vocab": out.get("vocab", []) or []}
        if out["errors"]:
            out = self.verify(out)
        # ALWAYS-run deterministic net: drops German/French intrusions and sets an
        # honest `verified` flag — independent of whether the LLM verify() ran.
        return grounding.filter_feedback(out)

    def verify(self, feedback: dict) -> dict:
        """Second pass: drop any 'correct' form that isn't confidently valid Luxembourgish."""
        trusted = trusted_word_list()
        system = (f"{_BASE}\n\nTASK: Re-check these proposed corrections. Remove any item whose "
                  f"'correct' form is not confidently CORRECT standard Lëtzebuergesch (LOD). When "
                  f"in doubt, drop it. Here are known-correct words for reference: {trusted[:4000]}.\n"
                  'Return JSON: {"correction":"cleaned English note or \'\'",'
                  '"errors":[{"category":"","wrong":"","correct":"","note":""}],'
                  '"vocab":[{"lb":"","en":""}]}')
        contents = [_msg("user", json.dumps(feedback, ensure_ascii=False))]
        try:
            out = self._generate(system=system, contents=contents, retries=1)
            return {"correction": out.get("correction", feedback.get("correction", "")),
                    "errors": out.get("errors", []) or [],
                    "vocab": out.get("vocab", feedback.get("vocab", [])) or [],
                    "_verified_by_llm": True}  # signal the second pass actually ran
        except (BrainBusy, BrainError):
            return feedback  # verification is best-effort; never block on it

    # ---- weak-spots: map spoken/exam errors onto the CLOSED taxonomy -----
    def tag_errors(self, *, errors: list[dict], taxonomy_lines: str,
                   valid_ids: set[str]) -> list[Optional[str]]:
        """Map each already-VERIFIED error onto ONE skill id from the FIXED
        Weak-Spots taxonomy (or null if none fits). Returns a list aligned to
        `errors` (same length/order). Conservative: on a busy model or any parse
        problem it returns all-null, so nothing is mis-tagged into the ledger.

        Low-resource-LB safety: the model may ONLY pick from the closed list
        (enforced again here against `valid_ids`); it never invents a category."""
        if not errors:
            return []
        system = (
            f"{_BASE}\n\nTASK: A learner's Luxembourgish errors have already been "
            "verified. For EACH error, choose the ONE skill from this FIXED list that "
            "best explains it, using EXACTLY the skill id. If none fits, use null. "
            "Do NOT invent ids.\n"
            f"SKILLS:\n{taxonomy_lines}\n"
            'Return JSON: {"tags":["<skill id or null>", ...]} — one entry per error, '
            "in the same order.")
        payload = [{"i": i, "wrong": e.get("wrong", ""), "correct": e.get("correct", ""),
                    "category": e.get("category", ""), "note": e.get("note", "")}
                   for i, e in enumerate(errors)]
        try:
            out = self._generate(system=system,
                                 contents=[json.dumps(payload, ensure_ascii=False)],
                                 retries=1)
        except (BrainBusy, BrainError):
            return [None] * len(errors)
        tags = out.get("tags", []) if isinstance(out, dict) else []
        result: list[Optional[str]] = []
        for i in range(len(errors)):
            t = tags[i] if i < len(tags) else None
            result.append(t if isinstance(t, str) and t in valid_ids else None)
        return result

    # ---- picture-description coverage feedback ---------------------------
    def picture_feedback(self, *, transcript: str, expected_points: list[dict]) -> dict:
        """Grade a picture description against the scene's expected_points.

        `transcript` is the learner's full description so far (their turns).
        `expected_points` is the scene's FIXED closed set of `{key, label_en}`.
        Returns {"coverage": {<key>: bool, ...}, "suggestions": [{"lb","en"}, ... <=2]}.
        Suggestions are vetted-style: short correct LOD phrases the learner could add,
        grounded in the trusted word list — NEVER invented Luxembourgish."""
        keys = [p.get("key", "") for p in (expected_points or []) if p.get("key")]
        empty = {"coverage": {k: False for k in keys}, "suggestions": []}
        if not keys:
            return empty
        trusted = trusted_word_list()
        labels = "; ".join(f"{p.get('key')}: {p.get('label_en')}"
                           for p in expected_points if p.get("key"))
        system = (
            f"{_BASE}\n\nTASK: A learner is describing a picture for the Sproochentest. Below is "
            f"their description (their words only). For EACH expected point, decide if they have "
            f"covered it (true) or not yet (false). The expected points are a FIXED set — use "
            f"EXACTLY these keys, all of them, no others: {labels}.\n"
            f"Then give UP TO 2 short suggestions of correct Luxembourgish the learner could add "
            f"next to cover a MISSING point. Each suggestion is one short, natural, level-A2 "
            f"phrase. Use ONLY confidently correct standard Lëtzebuergesch (LOD); NEVER invent "
            f"words or substitute German/French. Prefer these known-correct words: {trusted[:4000]}.\n"
            f"If every point is covered, return an empty suggestions array.\n"
            'Return JSON: {"coverage":{"<key>":true|false, ...},'
            '"suggestions":[{"lb":"short Luxembourgish phrase","en":"English gloss"}]}'
        )
        contents = [_msg("user", transcript or "(no description yet)")]
        try:
            out = self._generate(system=system, contents=contents)
        except (BrainBusy, BrainError):
            return empty
        raw_cov = out.get("coverage", {}) or {}
        # Enforce the FIXED closed key set regardless of what the model returned.
        coverage = {k: bool(raw_cov.get(k, False)) for k in keys}
        suggestions = []
        for sgg in (out.get("suggestions", []) or [])[:2]:
            lb = (sgg.get("lb") or "").strip()
            # Drop any suggestion that smuggles a German/French intrusion.
            if lb and not grounding.has_intrusion(lb):
                suggestions.append({"lb": lb, "en": (sgg.get("en") or "").strip()})
        return {"coverage": coverage, "suggestions": suggestions}

    # ---- AI-examiner mock exam ------------------------------------------
    def exam_turn(self, *, history: list[dict], topic: str, phase: str,
                  picture_ctx: Optional[dict] = None) -> dict:
        """One strict INLL-examiner turn in the mock Sproochentest oral exam.

        Reuses PERSONAS['examiner'] (formal Dir/Iech, terse, neutral, NO hints/
        starters/praise) — the deliberate OPPOSITE of the tutor reflex. `phase`
        is one of intro|topic_qa|picture|wrap and shapes the task; `history` is
        the prior exchanges (role user|model). For phase=='picture', `picture_ctx`
        (a scene dict with title_en / scene_tags / expected_points) anchors the
        ask. Returns {"question_lb": "...", "question_en": "English gloss"} — a
        single probing question/instruction with NO correction or feedback."""
        examiner = PERSONAS["examiner"]["persona_rule"]
        phase_task = {
            "intro": (
                f"This is the OPENING of the exam. Greet the candidate formally and briefly "
                f"(e.g. 'Gudde Mëtteg'), state that you will talk about the topic '{topic}', "
                f"then ask the FIRST question on that topic. One greeting line + one question."),
            "topic_qa": (
                f"You are in the TOPIC discussion about '{topic}'. Ask ONE further question or "
                f"a probing follow-up (Firwat? Wéi oft? Mat wiem? Säit wéini?) that pushes the "
                f"candidate to expand (answer -> reason -> example). Do not repeat a question "
                f"already asked in the history."),
            "picture": (
                "Move to the PICTURE-DESCRIPTION task. Instruct the candidate to describe the "
                "photo in front of them (who/where/weather/what they are doing/your opinion), "
                "OR — if they have already begun — ask ONE short follow-up about a point they "
                "have not covered yet. You CANNOT see the image, so never assert visual details; "
                "ask, do not describe."),
            "wrap": (
                "CLOSE the exam now. Thank the candidate formally and tell them the exam is "
                "finished (e.g. 'Merci, d'Examen ass eriwwer.'). Ask NO further question."),
        }.get(phase, "Ask one clear formal question.")

        pic_line = ""
        if phase == "picture" and picture_ctx:
            title = picture_ctx.get("title_en") or topic
            tags = ", ".join(picture_ctx.get("scene_tags", []) or [])
            points = "; ".join(
                f"{p.get('key')}: {p.get('label_en')}"
                for p in picture_ctx.get("expected_points", []) or [])
            pic_line = f"\nThe candidate's photo is: \"{title}\"."
            if tags:
                pic_line += f" Scene tags: {tags}."
            if points:
                pic_line += (f" Draw the candidate toward these points one at a time (do NOT "
                             f"list them outright): {points}.")

        system = (
            f"{_BASE}\n\nPERSONA: {examiner}\n"
            f"{REGISTER_RULES['formal']}\n"
            f"TASK: {phase_task}{pic_line}\n"
            "Speak ONLY in the examiner's voice: terse, neutral, formal Dir/Iech. Ask exactly "
            "ONE thing. Give NO hints, NO starter phrases, NO praise, NO correction, NO feedback "
            "on what the candidate said — this is an exam, not a lesson.\n"
            'Return JSON: {"question_lb":"the examiner\'s Luxembourgish line","question_en":"English translation"}')

        contents = [_msg(h["role"], h["text"]) for h in history[-10:]]
        # Nudge the model to produce the next examiner turn given the state.
        contents.append(_msg("user", "(Produce the examiner's next turn for this phase.)"))
        out = self._generate(system=system, contents=contents)
        return {"question_lb": out.get("question_lb", ""),
                "question_en": out.get("question_en", "")}

    def exam_grade(self, *, transcript: str, errors: list[dict], topic: str,
                   picture_coverage: Optional[dict] = None) -> dict:
        """Grade a finished mock exam and return the FIXED-shape RUBRIC.

        FORMATIVE only — a practice estimate, NEVER an official INLL score.
        Grades content/structure over orthography and treats odd ASR tokens as
        possible mishearings. Five fixed criterion keys, a verdict, exactly three
        'to reach A2' actions, and a formative note. Routed through _generate()
        with the LOD-only grounding; on a busy model it raises so the caller can
        return 503 (the transcript is preserved)."""
        cov_line = ""
        if picture_coverage:
            covered = [k for k, v in picture_coverage.items() if v]
            missing = [k for k, v in picture_coverage.items() if not v]
            cov_line = (f"\nPicture-task coverage — covered: {covered or 'none'}; "
                        f"not covered: {missing or 'none'}.")
        err_line = json.dumps(errors[:12], ensure_ascii=False) if errors else "[]"
        system = (
            f"{_BASE}\n\n"
            "TASK: You are scoring a FORMATIVE MOCK of the Sproochentest oral exam (target: "
            f"SPEAKING A2). Topic was '{topic}'. Below is the candidate's full transcript (their "
            "turns only) plus a list of recurring errors flagged during the session.\n"
            "Judge CONTENT and STRUCTURE over spelling/orthography. Many tokens come from "
            "speech-recognition, so treat odd/garbled words as possible MISHEARINGS, never as "
            "spelling mistakes. Reward: answering the question, giving reasons + examples "
            "(answer -> why -> example), range of vocabulary, basic grammar accuracy, staying in "
            "the interaction, and (for the picture task) coverage of who/where/weather/actions/"
            f"opinion.{cov_line}\n"
            "Grade each of the FIVE fixed criteria with a band and a one-sentence English comment. "
            "Then give an overall verdict and EXACTLY THREE concrete actions to reach A2.\n"
            "BAND is one of: below_a2 | approaching_a2 | at_a2 | above_a2. VERDICT is one of: "
            "pass | borderline | fail. This is a practice estimate, NOT an official INLL result — "
            "say so in formative_note and never claim official scoring.\n"
            'Return JSON with EXACTLY this shape and these keys: '
            '{"criteria":['
            '{"key":"fluency","label":"Fluency & delivery","band":"<BAND>","comment":"..."},'
            '{"key":"vocabulary","label":"Vocabulary range","band":"<BAND>","comment":"..."},'
            '{"key":"grammar","label":"Grammar & accuracy","band":"<BAND>","comment":"..."},'
            '{"key":"interaction","label":"Interaction & responses","band":"<BAND>","comment":"..."},'
            '{"key":"pronunciation","label":"Pronunciation (from text)","band":"<BAND>","comment":"..."}'
            '],"verdict":"pass|borderline|fail","actions":["...","...","..."],'
            '"formative_note":"Practice estimate — not an official INLL result."}')
        contents = [_msg("user",
                         f"CANDIDATE TRANSCRIPT:\n{transcript or '(no transcript)'}\n\n"
                         f"RECURRING ERRORS:\n{err_line}")]
        out = self._generate(system=system, contents=contents)
        return self._normalize_rubric(out)

    @staticmethod
    def _normalize_rubric(out: dict) -> dict:
        """Coerce the model output into the FIXED RUBRIC contract (the UI and the
        grader share these exact keys), filling any gaps defensively."""
        labels = {
            "fluency": "Fluency & delivery",
            "vocabulary": "Vocabulary range",
            "grammar": "Grammar & accuracy",
            "interaction": "Interaction & responses",
            "pronunciation": "Pronunciation (from text)",
        }
        valid_bands = {"below_a2", "approaching_a2", "at_a2", "above_a2"}
        by_key = {c.get("key"): c for c in (out.get("criteria") or []) if isinstance(c, dict)}
        criteria = []
        for key, label in labels.items():
            c = by_key.get(key, {})
            band = c.get("band") if c.get("band") in valid_bands else "approaching_a2"
            criteria.append({"key": key, "label": label, "band": band,
                             "comment": (c.get("comment") or "").strip()})
        verdict = out.get("verdict")
        if verdict not in ("pass", "borderline", "fail"):
            verdict = "borderline"
        actions = [a.strip() for a in (out.get("actions") or []) if isinstance(a, str) and a.strip()]
        defaults = [
            "Always answer with a reason and an example (answer → why → example), never one word.",
            "Drill the question types (gär, léiwer, säit wéini, wéi oft, wéi) so the answer shape is automatic.",
            "Speak Luxembourgish aloud daily to build fluency and reduce hesitation.",
        ]
        for d in defaults:
            if len(actions) >= 3:
                break
            actions.append(d)
        actions = actions[:3]
        note = (out.get("formative_note") or "").strip() or \
            "Practice estimate — not an official INLL result."
        return {"criteria": criteria, "verdict": verdict, "actions": actions,
                "formative_note": note}

    # ---- listening + debrief --------------------------------------------
    def listening_exercise(self, *, genre: str, level: str, theme: str) -> dict:
        system = (f"{_BASE}\n\nTASK: Create ONE Luxembourgish listening item. Genre: {genre}. "
                  f"Difficulty CEFR {level}. Theme: {theme}. Natural standard Lëtzebuergesch, "
                  f"4-8 sentences for TTS.\n"
                  'Return JSON: {"title":"short English title","genre":"' + genre + '",'
                  '"transcript_lb":"the passage","questions":[{"question_en":"","options_en":["","",""],'
                  '"answer_index":0,"explanation_en":""}]}  Make 3 questions, one correct each, vary answer_index.')
        return self._generate(system=system, contents=["Generate it now."])

    def session_summary(self, errors: list[dict], turns: int) -> str:
        if not errors:
            return f"Nice work — {turns} exchanges with no recurring mistakes flagged. Keep going!"
        system = (f"{_BASE}\n\nTASK: Write a SHORT encouraging English debrief (3-5 bullets) of the "
                  f"top patterns to work on, each with the correct Luxembourgish form.\n"
                  'Return JSON: {"summary":"...markdown..."}')
        try:
            return self._generate(system=system,
                                  contents=[json.dumps(errors, ensure_ascii=False)]).get("summary", "")
        except (BrainBusy, BrainError):
            return "Good session! (Couldn't generate a full debrief just now.)"


_brain: Brain | None = None


def get_brain() -> Brain:
    global _brain
    if _brain is None:
        _brain = Brain()
    return _brain

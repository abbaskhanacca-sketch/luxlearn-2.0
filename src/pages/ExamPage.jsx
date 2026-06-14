import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Mic, Send, Volume2, Languages, Loader2, GraduationCap, Clock,
  AlertTriangle, Pencil, RotateCcw, Image as ImageIcon, Play,
} from "lucide-react";
import { ai, speak } from "../utils/aiApi";
import { Button, Card, ScreenHeader, StatPill } from "../components/ui";
import { ExamDebrief } from "../components/exam/ExamDebrief";

/* ============================================================================
   ExamPage — a timed mock of the A2 Sproochentest oral exam.

   PHASE MACHINE (server-driven): "intro" → "topic_qa" → "picture" → "wrap".
   The SERVER owns the clock: each turn carries `deadline_ts` (epoch seconds)
   + `time_remaining` (seconds). The visible countdown is derived locally from
   `deadline_ts` (we tick a clock every second and compute remaining = deadline
   − now), so it stays correct across re-renders and network latency. When a
   turn FAILS (BrainBusy/503/offline) we FREEZE the timer at its last value and
   keep the whole session intact so the candidate can retry without losing it.

   EXAM CONDITIONS: there is NO correction/feedback bubble (unlike the Tutor).
   `ai.examTurn` carries no feedback fields and we never call a feedback path —
   so nothing to suppress beyond simply not rendering one. The examiner speaks
   in the strict, formal register the backend persona enforces.
   ============================================================================ */

const PHASES = [
  { id: "intro", label: "Intro" },
  { id: "topic_qa", label: "Topic" },
  { id: "picture", label: "Picture" },
  { id: "wrap", label: "Wrap-up" },
];
const PHASE_INDEX = Object.fromEntries(PHASES.map((p, i) => [p.id, i]));

function fmt(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function ExamPage() {
  const navigate = useNavigate();
  const [brainOk, setBrainOk] = useState(true);

  // session lifecycle
  const [session, setSession] = useState(null);
  const [phase, setPhase] = useState(null);
  const [examiner, setExaminer] = useState(null);   // { name, greeting }
  const [topic, setTopic] = useState(null);         // { id, title_lb, title_en }
  const [picture, setPicture] = useState(null);     // { id, file, title_en } during picture phase
  const [result, setResult] = useState(null);       // RUBRIC after end
  const [recap, setRecap] = useState(null);         // post-exam weak-spot recap
  const [starting, setStarting] = useState(false);
  const [startErr, setStartErr] = useState(null);

  // timer: `deadline` is epoch SECONDS for the current phase; `frozenLeft` holds
  // a paused remaining value when a turn errored (so the clock visibly stops).
  const [deadline, setDeadline] = useState(null);
  const [frozenLeft, setFrozenLeft] = useState(null);
  const [now, setNow] = useState(() => Date.now() / 1000);

  // chat loop
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [draftFromVoice, setDraftFromVoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [lastQuestion, setLastQuestion] = useState(""); // most recent examiner prompt (for Repeat)

  const scrollRef = useRef(null);
  const keyRef = useRef(0);
  const rec = useRef({ media: null, chunks: [], stream: null });

  const nextKey = () => ++keyRef.current;
  const add = (m) => setMessages((p) => [...p, m]);
  const patch = (key, p) => setMessages((prev) => prev.map((m) => (m.key === key ? { ...m, ...p } : m)));

  useEffect(() => {
    ai.warm();
    ai.health().then((h) => setBrainOk(!!h.brain_configured)).catch(() => {});
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages, busy, transcribing]);

  // 1-second clock — only runs while a live deadline exists and we're not frozen.
  // `now` is seeded synchronously in applyServer when a deadline is set, so the
  // first rendered value is already correct; the interval just keeps it ticking.
  useEffect(() => {
    if (deadline == null || frozenLeft != null || result) return;
    const id = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(id);
  }, [deadline, frozenLeft, result]);

  // Remaining seconds: frozen value when paused, else derived from deadline−now.
  const timeLeft =
    frozenLeft != null ? frozenLeft : deadline != null ? Math.max(0, deadline - now) : null;

  /* Apply a server turn/start payload: drive the phase + the timer. The server
     is the source of truth — we prefer `deadline_ts` (absolute, latency-proof)
     and fall back to now+time_remaining if only the relative value is sent. */
  const applyServer = useCallback((res) => {
    if (res.phase) setPhase(res.phase);
    setPicture(res.picture || null);
    if (res.question) setLastQuestion(res.question);
    const nowS = Date.now() / 1000;
    setNow(nowS); // seed the clock so the first render shows the correct remaining
    if (typeof res.deadline_ts === "number") setDeadline(res.deadline_ts);
    else if (typeof res.time_remaining === "number") setDeadline(nowS + res.time_remaining);
    setFrozenLeft(null); // resume the clock on any successful exchange
  }, []);

  const startExam = async (short = false) => {
    setStarting(true);
    setStartErr(null);
    setResult(null);
    setMessages([]);
    setPicture(null);
    setDraft("");
    setDraftFromVoice(false);
    try {
      const res = await ai.examStart({ short });
      setSession(res.session_id);
      setExaminer(res.examiner || null);
      setTopic(res.topic || null);
      applyServer(res);
      const greet = res.examiner?.greeting;
      const intro = [greet, res.question].filter(Boolean).join("\n\n");
      add({ key: nextKey(), role: "examiner", text: intro });
      speak(greet ? `${greet} ${res.question || ""}` : res.question || "");
    } catch (e) {
      setStartErr(e.busy ? "The examiner is busy right now — try again in a moment." : e.message);
    }
    setStarting(false);
  };

  // Send the confirmed/edited draft as the candidate's turn.
  const sendDraft = () => {
    const text = draft.trim();
    if (!text || busy || ending || !session) return;
    setDraft("");
    setDraftFromVoice(false);
    const key = nextKey();
    add({ key, role: "candidate", text, fromVoice: draftFromVoice, status: "sending" });
    doTurn(key, text);
  };

  const doTurn = async (key, text) => {
    setBusy(true);
    try {
      const res = await ai.examTurn(session, text);
      patch(key, { status: "ok" });
      applyServer(res);
      if (res.question) add({ key: nextKey(), role: "examiner", text: res.question });
      if (res.question) speak(res.question);
      // NO correction/feedback bubble here — exam conditions.
    } catch (e) {
      // FREEZE the timer at its current value + keep the message so we never
      // lose the session; the candidate can retry the exact same turn.
      setFrozenLeft(timeLeft);
      patch(key, {
        status: "failed",
        error: e.busy ? "Examiner was busy" : e.offline ? "Lost connection" : e.message,
      });
    }
    setBusy(false);
  };

  const retry = (key, text) => {
    patch(key, { status: "sending", error: null });
    setFrozenLeft(null); // resume clock optimistically; re-freezes if it fails again
    doTurn(key, text);
  };

  const finishExam = async () => {
    if (!session || ending) return;
    setEnding(true);
    setFrozenLeft(timeLeft); // stop the clock while grading
    try {
      const res = await ai.examEnd(session);
      setResult(res.result || res);
      setRecap(res.recap || null);
    } catch (e) {
      // Keep the session + timer state; let them try again.
      add({
        key: nextKey(),
        role: "info",
        text: e.busy
          ? "Grading is busy — tap “Finish & grade” again."
          : "Couldn't grade the exam: " + e.message,
      });
    }
    setEnding(false);
  };

  /* mic → editable draft (reused from TutorPage; we never auto-send). */
  const toggleMic = async () => {
    if (recording) {
      rec.current.media?.stop();
      rec.current.stream?.getTracks().forEach((t) => t.stop());
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream);
      rec.current = { media, chunks: [], stream };
      media.ondataavailable = (e) => e.data.size && rec.current.chunks.push(e.data);
      media.onstop = onRecStop;
      media.start();
      setRecording(true);
    } catch {
      add({ key: nextKey(), role: "info", text: "Microphone blocked. On a phone, open the app over HTTPS (Tailscale)." });
    }
  };

  const onRecStop = async () => {
    const { media, chunks } = rec.current;
    const blob = new Blob(chunks, { type: media.mimeType || "audio/webm" });
    setTranscribing(true);
    try {
      const text = await ai.asr(blob);
      setDraft(text || "");
      setDraftFromVoice(true);
    } catch (e) {
      add({ key: nextKey(), role: "info", text: "Couldn't transcribe: " + e.message });
    }
    setTranscribing(false);
  };

  // ---- DEBRIEF view -------------------------------------------------------
  if (result) {
    return (
      <div className="min-h-screen flex flex-col">
        <ScreenHeader
          title={
            <h1 className="text-title font-extrabold text-content flex items-center gap-2">
              <GraduationCap size={20} className="text-primary" /> Mock exam
            </h1>
          }
        />
        <ExamDebrief
          result={result}
          recap={recap}
          onFixMistakes={() => navigate("/fix-mistakes")}
          onRetry={() => { setResult(null); setRecap(null); setSession(null); startExam(false); }}
          onBack={() => navigate("/")}
        />
      </div>
    );
  }

  // ---- START / LANDING view ----------------------------------------------
  if (!session) {
    return (
      <div className="min-h-screen flex flex-col">
        <ScreenHeader
          title={
            <h1 className="text-title font-extrabold text-content flex items-center gap-2">
              <GraduationCap size={20} className="text-primary" /> Mock exam
            </h1>
          }
        />
        <div className="max-w-2xl mx-auto w-full px-4 py-4 space-y-4">
          {!brainOk && <BrainWarning />}
          <Card padding="lg" className="text-center space-y-3">
            <div className="w-14 h-14 rounded-pill bg-success-soft text-primary flex items-center justify-center mx-auto">
              <GraduationCap size={28} />
            </div>
            <h2 className="text-subtitle font-extrabold text-content">Timed Sproochentest mock</h2>
            <p className="text-footnote text-content-muted leading-snug">
              A formal examiner greets you, asks about a topic, then shows you a picture to
              describe — all on a clock, like the real A2 oral test. No corrections during the
              exam; you get a scored debrief at the end.
            </p>
            <p className="text-overline text-content-faint">
              Practice estimate only — not an official INLL result.
            </p>
            {startErr && (
              <p className="text-footnote text-danger flex items-center justify-center gap-1.5">
                <AlertTriangle size={14} /> {startErr}
              </p>
            )}
            <div className="flex flex-col gap-2 pt-1">
              <Button size="lg" fullWidth onClick={() => startExam(false)} loading={starting}
                leftIcon={!starting ? <Play size={18} /> : null}>
                {starting ? "Starting…" : "Start full mock"}
              </Button>
              <Button size="sm" variant="ghost" fullWidth onClick={() => startExam(true)} disabled={starting}
                leftIcon={<Clock size={15} />}>
                Quick daily mock (shorter)
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // ---- LIVE EXAM view -----------------------------------------------------
  const lowTime = timeLeft != null && timeLeft <= 30;
  const inWrap = phase === "wrap";

  return (
    <div className="min-h-screen flex flex-col">
      <ScreenHeader
        title={
          <h1 className="text-title font-extrabold text-content flex items-center gap-2">
            <GraduationCap size={20} className="text-primary" /> Mock exam
          </h1>
        }
        right={
          timeLeft != null ? (
            <StatPill
              icon={<Clock size={15} />}
              value={fmt(timeLeft)}
              tone={lowTime ? "danger" : "neutral"}
              solid={lowTime}
              label={`${fmt(timeLeft)} remaining`}
              className={frozenLeft != null ? "opacity-60" : ""}
            />
          ) : null
        }
      >
        <PhaseBar phase={phase} />
      </ScreenHeader>

      {/* Examiner identity card (static art — NOT a new voice). */}
      {examiner && (
        <div className="max-w-2xl mx-auto w-full px-4 pt-3">
          <Card padding="sm" className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-pill bg-secondary-soft text-secondary flex items-center justify-center shrink-0">
              <GraduationCap size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-footnote font-extrabold text-content truncate">{examiner.name || "Examiner"}</p>
              <p className="text-overline text-content-subtle truncate">
                {topic?.title_en ? `Topic: ${topic.title_en}` : "INLL examiner · formal"}
              </p>
            </div>
            {frozenLeft != null && (
              <span className="ml-auto text-overline text-warning font-bold flex items-center gap-1 shrink-0">
                <AlertTriangle size={12} /> paused
              </span>
            )}
          </Card>
        </div>
      )}

      {/* Picture phase: render the scene image from the turn's picture.file. */}
      {phase === "picture" && picture && (
        <div className="max-w-2xl mx-auto w-full px-4 pt-3">
          <Card padding="none" className="overflow-hidden">
            <img
              src={picture.file || `/pictures/${picture.id}.svg`}
              alt={picture.title_en || "Scene to describe"}
              className="w-full h-auto block bg-surface-sunken"
              loading="lazy"
            />
            <div className="px-4 py-2 border-t border-border flex items-center gap-2">
              <ImageIcon size={14} className="text-secondary shrink-0" />
              <span className="text-footnote font-bold text-content">{picture.title_en}</span>
            </div>
          </Card>
        </div>
      )}

      {/* Transcript */}
      <div ref={scrollRef} className="flex-1 overflow-auto max-w-2xl mx-auto w-full px-4 pt-3 pb-44 space-y-3">
        {messages.map((m) => (
          <ExamMessage key={m.key} m={m} onRetry={() => retry(m.key, m.text)} />
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-content-faint text-footnote">
            <Loader2 size={16} className="animate-spin" /> examiner is listening…
          </div>
        )}
        {inWrap && !busy && (
          <Card padding="sm" className="!bg-secondary-soft !border-secondary/40 text-center">
            <p className="text-footnote text-content">
              The examiner has closed the interview. Tap <b>Finish &amp; grade</b> for your debrief.
            </p>
          </Card>
        )}
      </div>

      {/* Composer — sticky above the BottomTabBar, safe-area aware. */}
      <div
        className="sticky z-20 frosted bg-surface/95"
        style={{ bottom: "calc(var(--spacing-tab) + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="max-w-2xl mx-auto w-full px-4 pt-2 pb-3">
          <div className="flex gap-2 mb-2">
            <ComposerBtn icon={RotateCcw} label="Repeat" onClick={() => speak(lastQuestion, 1)} disabled={!lastQuestion} />
            <Button size="sm" variant="ghost" className="ml-auto" onClick={finishExam} loading={ending}
              disabled={busy || ending}>
              Finish &amp; grade
            </Button>
          </div>
          {transcribing && (
            <div role="status" aria-live="polite" className="text-overline text-secondary mb-1 flex items-center gap-1">
              <Loader2 size={12} className="animate-spin" /> transcribing…
            </div>
          )}
          {draftFromVoice && draft && (
            <div className="text-overline text-content-faint mb-1 flex items-center gap-1">
              <Pencil size={11} /> heard this — check &amp; edit before sending
            </div>
          )}
          <div className="flex items-center gap-2">
            <button onClick={toggleMic}
              aria-label={recording ? "Stop recording" : "Record your answer"}
              aria-pressed={recording}
              disabled={inWrap}
              className={`w-12 h-12 rounded-btn flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 ${recording ? "bg-danger text-on-danger animate-pulse" : "bg-secondary-soft text-secondary"}`}>
              <Mic size={20} />
            </button>
            <input value={draft}
              onChange={(e) => { setDraft(e.target.value); setDraftFromVoice(false); }}
              onKeyDown={(e) => { if (e.key === "Enter") sendDraft(); }}
              placeholder={inWrap ? "Interview closed — tap Finish & grade" : "Speak or type your answer in Luxembourgish…"}
              disabled={inWrap}
              className={`flex-1 rounded-btn border bg-surface text-content px-3 h-12 text-body disabled:opacity-50 ${draftFromVoice ? "border-secondary" : "border-border"}`} />
            <button onClick={sendDraft} disabled={busy || ending || inWrap || !draft.trim()}
              aria-label="Send"
              className="w-12 h-12 rounded-btn bg-primary text-on-primary flex items-center justify-center shrink-0 disabled:opacity-40">
              <Send size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Phase progress strip in the header sub-row. */
function PhaseBar({ phase }) {
  const active = PHASE_INDEX[phase] ?? -1;
  return (
    <div className="mt-3 flex gap-1.5" role="list" aria-label="Exam phase">
      {PHASES.map((p, i) => {
        const done = i < active;
        const isNow = i === active;
        return (
          <div key={p.id} role="listitem" className="flex-1 flex flex-col gap-1">
            <div
              className={`h-1.5 rounded-pill ${done ? "bg-primary" : isNow ? "bg-primary" : "bg-surface-sunken"}`}
              aria-hidden="true"
            />
            <span
              className={`text-caption font-bold text-center ${isNow ? "text-primary" : done ? "text-content-muted" : "text-content-faint"}`}
              aria-current={isNow ? "step" : undefined}
            >
              {p.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ComposerBtn({ icon: Icon, label, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="flex items-center gap-1 text-overline font-semibold px-3 h-9 rounded-pill bg-surface-sunken text-content-muted disabled:opacity-40">
      <Icon size={13} /> {label}
    </button>
  );
}

/* A single transcript turn. NOTE: there is deliberately NO feedback/correction
   rendering anywhere here — this is the exam-conditions difference vs. the Tutor. */
function ExamMessage({ m, onRetry }) {
  if (m.role === "info")
    return <p className="text-center text-overline text-content-faint italic">{m.text}</p>;

  if (m.role === "candidate")
    return (
      <div className="flex flex-col items-end gap-1">
        <div className={`max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-body whitespace-pre-wrap ${m.status === "failed" ? "bg-danger-soft text-content border border-danger" : "bg-primary text-on-primary"}`}>
          {m.text}
        </div>
        {m.fromVoice && m.status !== "failed" && (
          <span className="text-caption text-content-faint mr-1">↑ what I heard (you confirmed)</span>
        )}
        {m.status === "sending" && (
          <span className="text-caption text-content-faint mr-1 flex items-center gap-1">
            <Loader2 size={11} className="animate-spin" /> sending…
          </span>
        )}
        {m.status === "failed" && (
          <button onClick={onRetry} className="text-caption text-danger flex items-center gap-1 mr-1">
            <AlertTriangle size={12} /> {m.error || "failed"} — tap to retry
          </button>
        )}
      </div>
    );

  // examiner
  return (
    <div className="flex flex-col items-start">
      <div className="max-w-[88%] rounded-2xl rounded-bl-md bg-surface border border-border px-3.5 py-2.5">
        <div className="text-callout text-content whitespace-pre-wrap" lang="lb">{m.text}</div>
        <div className="flex gap-3 mt-1.5">
          <button onClick={() => speak(m.text)} className="text-secondary flex items-center gap-1 text-overline">
            <Volume2 size={14} /> Play
          </button>
          <button onClick={() => speak(m.text, 0.7)} className="text-content-subtle flex items-center gap-1 text-overline">
            <Languages size={14} /> Slow
          </button>
        </div>
      </div>
    </div>
  );
}

function BrainWarning() {
  return (
    <Card padding="sm" className="!bg-warning-soft !border-warning text-content">
      <p className="text-footnote flex items-start gap-2">
        <AlertTriangle size={16} className="text-warning shrink-0 mt-0.5" />
        <span>
          No Gemini key set. Add <code className="font-semibold">GEMINI_API_KEY</code> to{" "}
          <code className="font-semibold">.env</code> and restart the backend.
        </span>
      </p>
    </Card>
  );
}

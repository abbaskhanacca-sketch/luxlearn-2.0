import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Mic, Send, Volume2, Languages, Sparkles, MessageCircle, Headphones,
  Loader2, RefreshCw, Flag, RotateCcw, Turtle, HelpCircle, AlertTriangle, Pencil,
  ClipboardCheck, Sprout, Building2, Check, Image as ImageIcon, ChevronLeft,
  ArrowRight,
} from "lucide-react";
import { ai, speak } from "../utils/aiApi";
import { Button, IconButton, Card, ScreenHeader, StatPill } from "../components/ui";
import { PERSONAS } from "../data/personas";
import { ScaffoldGuide } from "../components/picture/ScaffoldGuide";
import { TutorAvatar } from "../components/avatar/TutorAvatar";

const HELP_PROMPT =
  "(I'm stuck. Give me ONE simple example answer in Luxembourgish to your last question, with the English translation.)";

/* Map the persona `icon` NAME (string, from data/personas.js) → lucide component,
   keeping the data file JSX-free. */
const PERSONA_ICONS = { ClipboardCheck, Sprout, Building2 };

/* accent token → tint classes for the picker cards (token-based, no hex). */
const ACCENT = {
  danger: {
    ring: "border-danger ring-2 ring-danger/40",
    chip: "bg-danger-soft text-danger",
    icon: "text-danger",
  },
  primary: {
    ring: "border-primary ring-2 ring-primary/40",
    chip: "bg-success-soft text-primary",
    icon: "text-primary",
  },
  secondary: {
    ring: "border-secondary ring-2 ring-secondary/40",
    chip: "bg-secondary-soft text-secondary",
    icon: "text-secondary",
  },
};

export function TutorPage() {
  const [mode, setMode] = useState("converse");
  const [themes, setThemes] = useState([]);
  const [brainOk, setBrainOk] = useState(true);

  useEffect(() => {
    ai.themes().then(setThemes).catch(() => {});
    ai.warm();
    ai.health().then((h) => setBrainOk(!!h.brain_configured)).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <ScreenHeader
        title={
          <h1 className="text-title font-extrabold text-content flex items-center gap-2">
            <Sparkles size={20} className="text-primary" /> AI Tutor
          </h1>
        }
      >
        <div className="mt-3 flex gap-1 p-1 rounded-btn bg-surface-sunken">
          <Seg active={mode === "converse"} onClick={() => setMode("converse")} icon={MessageCircle} label="Converse" />
          <Seg active={mode === "listening"} onClick={() => setMode("listening")} icon={Headphones} label="Listening (B1)" />
        </div>
      </ScreenHeader>

      {!brainOk && (
        <div className="max-w-2xl mx-auto w-full px-4 pt-3">
          <Card padding="sm" className="!bg-warning-soft !border-warning text-content">
            <p className="text-footnote flex items-start gap-2">
              <AlertTriangle size={16} className="text-warning shrink-0 mt-0.5" />
              <span>
                No Gemini key set. Add <code className="font-semibold">GEMINI_API_KEY</code> to{" "}
                <code className="font-semibold">.env</code> and restart the backend.
              </span>
            </p>
          </Card>
        </div>
      )}

      {mode === "converse" ? <ConverseView themes={themes} /> : <ListeningView themes={themes} />}
    </div>
  );
}

function Seg({ active, onClick, icon: Icon, label }) {
  return (
    <button onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-1.5 h-11 rounded-sm text-footnote font-bold transition-colors ${
        active ? "bg-surface text-primary shadow-soft" : "text-content-subtle"}`}>
      <Icon size={16} /> {label}
    </button>
  );
}

/* ===================== CONVERSE ===================== */
const MODES = [
  { id: "interview", label: "Topic interview", hint: "Examiner-style Q&A (formal)" },
  { id: "roleplay", label: "Role-play", hint: "Everyday scene with a goal" },
  { id: "picture", label: "Picture", hint: "Describe a scene (formal)" },
];

function ConverseView({ themes }) {
  const [convMode, setConvMode] = useState("interview");
  const [themeId, setThemeId] = useState("");
  const [persona, setPersona] = useState(null);   // roleplay-only persona id
  const [pictures, setPictures] = useState([]);    // picture-mode scene list
  const [pictureId, setPictureId] = useState("");  // picture-mode chosen scene id
  const [coverage, setCoverage] = useState(null);  // latest picture coverage map
  const [session, setSession] = useState(null);
  const [activePicture, setActivePicture] = useState(null); // scene locked in at Start
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [draftFromVoice, setDraftFromVoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const scrollRef = useRef(null);
  const keyRef = useRef(0);
  const lastTutorRef = useRef("");
  const rec = useRef({ media: null, chunks: [], stream: null });

  // Load the bundled picture catalog (75 photos across 15 topics). The user
  // picks a topic then a photo — so we do NOT auto-select one here.
  useEffect(() => {
    ai.pictures().then(setPictures).catch(() => {});
  }, []);

  useEffect(() => { scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight); }, [messages, busy, transcribing]);

  const nextKey = () => ++keyRef.current;
  const add = (m) => setMessages((p) => [...p, m]);
  const patch = (key, p) => setMessages((prev) => prev.map((m) => (m.key === key ? { ...m, ...p } : m)));

  const start = async () => {
    setBusy(true);
    try {
      // persona only meaningful for roleplay; picture_id only for picture; null otherwise.
      const personaId = convMode === "roleplay" ? persona : null;
      const picId = convMode === "picture" ? (pictureId || null) : null;
      const chosenPic = picId ? pictures.find((p) => p.id === picId) || null : null;
      const res = await ai.converseStart(convMode, themeId || null, personaId, picId);
      setSession(res.session_id);
      setActivePicture(chosenPic);   // lock the scene for the whole session
      setCoverage(null);             // fresh checklist
      lastTutorRef.current = res.reply_lb;
      const sceneLabel = chosenPic ? chosenPic.title_en : res.theme.title_en;
      const opening = [
        { key: nextKey(), role: "info", text: `${MODES.find((m) => m.id === convMode)?.label} · ${sceneLabel}` },
      ];
      // Conversation adaptation: the tutor quietly weaves these due weak spots
      // into the chat — the chip just tells the learner what to listen for.
      if (Array.isArray(res.focus) && res.focus.length > 0) {
        opening.push({
          key: nextKey(), role: "info",
          text: `Today's focus: ${res.focus.map((f) => f.label).join(" · ")}`,
        });
      }
      opening.push({ key: nextKey(), role: "tutor", lb: res.reply_lb, en: res.reply_en });
      setMessages(opening);
      speak(res.reply_lb);
    } catch (e) {
      add({ key: nextKey(), role: "info", text: e.busy ? "Tutor busy — tap Start again." : "Start failed: " + e.message });
    }
    setBusy(false);
  };

  // send the draft (after the user has confirmed/edited it)
  const sendDraft = () => {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft(""); setDraftFromVoice(false);
    const key = nextKey();
    const respondingTo = lastTutorRef.current;
    add({ key, role: "user", text, fromVoice: draftFromVoice, status: "sending", respondingTo });
    doTurn(key, text, respondingTo);
  };

  const helpMe = () => {
    if (!session || busy) return;
    const key = nextKey();
    const respondingTo = lastTutorRef.current;
    add({ key, role: "user", text: HELP_PROMPT, help: true, status: "sending", respondingTo });
    doTurn(key, HELP_PROMPT, respondingTo, /*skipFeedback*/ true);
  };

  const doTurn = async (key, text, respondingTo, skipFeedback) => {
    setBusy(true);
    try {
      const res = await ai.converseTurn(session, text);
      patch(key, { status: "ok" });
      lastTutorRef.current = res.reply_lb;
      add({ key: nextKey(), role: "tutor", lb: res.reply_lb, en: res.reply_en });
      speak(res.reply_lb);
      if (!skipFeedback) runFeedback(key, text, respondingTo);
    } catch (e) {
      patch(key, { status: "failed", error: e.busy ? "Tutor was busy" : e.message });
    }
    setBusy(false);
  };

  const runFeedback = async (key, text, respondingTo) => {
    patch(key, { fbLoading: true });
    try {
      const fb = await ai.converseFeedback(session, text, respondingTo);
      patch(key, { fbLoading: false, feedback: fb });
      // Picture mode: the feedback response also carries a `coverage` map
      // (expected_point key -> bool) + scaffold `suggestions`. Merge cumulatively
      // so a point already ticked stays ticked across turns.
      if (fb && fb.coverage && typeof fb.coverage === "object") {
        setCoverage((prev) => ({ ...(prev || {}), ...fb.coverage }));
      }
    } catch {
      patch(key, { fbLoading: false });
    }
  };

  const retry = (key, text, respondingTo) => {
    patch(key, { status: "sending", error: null });
    doTurn(key, text, respondingTo);
  };

  /* mic */
  const toggleMic = async () => {
    if (recording) {
      rec.current.media.stop();
      rec.current.stream.getTracks().forEach((t) => t.stop());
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
      // KEY CHANGE: fill the editable box, do NOT auto-send. User confirms/fixes first.
      setDraft(text || "");
      setDraftFromVoice(true);
    } catch (e) {
      add({ key: nextKey(), role: "info", text: "Couldn't transcribe: " + e.message });
    }
    setTranscribing(false);
  };

  const endSession = async () => {
    if (!session) return;
    setBusy(true);
    try {
      const res = await ai.converseEnd(session);
      add({ key: nextKey(), role: "debrief", text: res.summary });
      if (res.recap && (res.recap.mistakes?.length || res.recap.fix_due_count > 0)) {
        add({ key: nextKey(), role: "recap", recap: res.recap });
      }
    } catch (e) {
      add({ key: nextKey(), role: "info", text: "Debrief failed: " + e.message });
    }
    setBusy(false);
  };

  return (
    <>
      {/* setup bar */}
      <div className="max-w-2xl mx-auto w-full px-4 py-3 space-y-3">
        <div className="flex gap-1 p-1 rounded-btn bg-surface-sunken">
          {MODES.map((m) => (
            <button key={m.id} onClick={() => setConvMode(m.id)} title={m.hint}
              className={`flex-1 h-11 rounded-sm text-footnote font-bold transition-colors ${convMode === m.id ? "bg-surface text-primary shadow-soft" : "text-content-subtle"}`}>
              {m.label}
            </button>
          ))}
        </div>

        {/* PERSONA PICKER — roleplay only */}
        {convMode === "roleplay" && (
          <PersonaPicker selected={persona} onSelect={setPersona} disabled={busy} />
        )}

        {/* SCENE CHOOSER — picture mode, before Start */}
        {convMode === "picture" && (
          <ScenePicker
            pictures={pictures}
            themes={themes}
            selected={pictureId}
            onSelect={setPictureId}
            disabled={busy}
          />
        )}

        <div className="flex gap-2">
          {/* Theme selector is not meaningful in picture mode (the scene grounds it). */}
          {convMode !== "picture" && (
            <select value={themeId} onChange={(e) => setThemeId(e.target.value)}
              className="flex-1 rounded-btn border border-border bg-surface text-content px-3 h-11 text-footnote">
              <option value="">🎲 Random theme</option>
              {(themes || []).map((t) => <option key={t.id} value={t.id}>{t.title_en}</option>)}
            </select>
          )}
          <Button size="sm" fullWidth={convMode === "picture"} onClick={start} loading={busy}
            disabled={convMode === "picture" && !pictureId}>
            {session ? "Restart" : "Start"}
          </Button>
          {session && (
            <Button size="sm" variant="ghost" onClick={endSession} disabled={busy} leftIcon={<Flag size={14} />}>
              End
            </Button>
          )}
        </div>
      </div>

      {/* PICTURE PANEL — the scene image + live scaffold, above the chat. */}
      {session && convMode === "picture" && activePicture && (
        <div className="max-w-2xl mx-auto w-full px-4 pb-2 space-y-3">
          <Card padding="none" className="overflow-hidden">
            <img
              src={activePicture.file || `/pictures/${activePicture.id}.svg`}
              alt={activePicture.title_en || "Scene to describe"}
              className="w-full h-auto block bg-surface-sunken"
              loading="lazy"
            />
            <div className="px-4 py-2 border-t border-border flex items-center gap-2">
              <ImageIcon size={14} className="text-secondary shrink-0" />
              <span className="text-footnote font-bold text-content">{activePicture.title_en}</span>
              {activePicture.credit?.author && (
                <span className="ml-auto text-caption text-content-faint truncate" title={activePicture.credit.source || ""}>
                  Photo: {activePicture.credit.author} · {activePicture.credit.license}
                </span>
              )}
            </div>
          </Card>
          <ScaffoldGuide
            expectedPoints={activePicture.expected_points || []}
            coverage={coverage}
          />
        </div>
      )}

      {/* messages */}
      <div ref={scrollRef} className="flex-1 overflow-auto max-w-2xl mx-auto w-full px-4 pb-44 space-y-3">
        {messages.length === 0 && (
          <p className="text-center text-content-faint text-footnote mt-10">
            Choose a mode + theme and press <b>Start</b>. Tap 🎙️ to speak — you'll see what was heard and can fix it before sending.
          </p>
        )}
        {messages.map((m) => (
          <Message key={m.key} m={m} onRetry={() => retry(m.key, m.text, m.respondingTo)} />
        ))}
        {busy && <div className="flex items-center gap-2 text-content-faint text-footnote"><Loader2 size={16} className="animate-spin" /> tutor is thinking…</div>}
      </div>

      {/* composer — sticky above the BottomTabBar, safe-area aware so it never
          overlaps the tab bar / device notch. */}
      {session && (
        <div
          className="sticky z-20 frosted bg-surface/95"
          style={{ bottom: "calc(var(--spacing-tab) + env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="max-w-2xl mx-auto w-full px-4 pt-2 pb-3">
            <div className="flex gap-2 mb-2">
              <HelpBtn icon={HelpCircle} label="Help" onClick={helpMe} disabled={busy} />
              <HelpBtn icon={RotateCcw} label="Repeat" onClick={() => speak(lastTutorRef.current, 1)} />
              <HelpBtn icon={Turtle} label="Slower" onClick={() => speak(lastTutorRef.current, 0.7)} />
            </div>
            {transcribing && <div role="status" aria-live="polite" className="text-overline text-secondary mb-1 flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> transcribing…</div>}
            {draftFromVoice && draft && <div className="text-overline text-content-faint mb-1 flex items-center gap-1"><Pencil size={11} /> heard this — check & edit before sending</div>}
            <div className="flex items-center gap-2">
              <button onClick={toggleMic}
                aria-label={recording ? "Stop recording" : "Record your answer"}
                aria-pressed={recording}
                className={`w-12 h-12 rounded-btn flex items-center justify-center shrink-0 transition-colors ${recording ? "bg-danger text-on-danger animate-pulse" : "bg-secondary-soft text-secondary"}`}>
                <Mic size={20} />
              </button>
              <input value={draft} onChange={(e) => { setDraft(e.target.value); setDraftFromVoice(false); }}
                onKeyDown={(e) => { if (e.key === "Enter") sendDraft(); }}
                placeholder="Speak or type your Luxembourgish…"
                className={`flex-1 rounded-btn border bg-surface text-content px-3 h-12 text-body ${draftFromVoice ? "border-secondary" : "border-border"}`} />
              <button onClick={sendDraft} disabled={busy || !draft.trim()}
                aria-label="Send"
                className="w-12 h-12 rounded-btn bg-primary text-on-primary flex items-center justify-center shrink-0 disabled:opacity-40"><Send size={18} /></button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ---- Persona picker: accent-tinted, pressable Cards (icon + label + scenario) ---- */
function PersonaPicker({ selected, onSelect, disabled }) {
  return (
    <div>
      <p className="text-overline font-bold text-content-subtle mb-1.5 px-0.5">Choose who you're talking to</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Role-play persona">
        {PERSONAS.map((p) => {
          const Icon = PERSONA_ICONS[p.icon] || Sparkles;
          const a = ACCENT[p.accent] || ACCENT.secondary;
          const isSel = selected === p.id;
          return (
            <Card
              key={p.id}
              as={motion.button}
              whileTap={disabled ? undefined : { scale: 0.98 }}
              padding="sm"
              interactive={!disabled}
              role="radio"
              aria-checked={isSel}
              disabled={disabled}
              onClick={() => onSelect(isSel ? null : p.id)}
              className={`relative w-full min-h-[44px] text-left flex flex-col gap-1.5 ${isSel ? a.ring : "border-border"} ${disabled ? "opacity-60" : ""}`}
            >
              <div className="flex items-center gap-2">
                <span className={`w-9 h-9 rounded-pill flex items-center justify-center shrink-0 ${a.chip}`}>
                  <Icon size={18} className={a.icon} />
                </span>
                <span className="text-footnote font-extrabold text-content leading-tight">{p.label}</span>
                {isSel && (
                  <span className={`ml-auto w-5 h-5 rounded-pill flex items-center justify-center ${a.chip}`}>
                    <Check size={13} className={a.icon} />
                  </span>
                )}
              </div>
              <p className="text-overline text-content-subtle leading-snug">{p.scenario}</p>
              <span className={`text-caption font-bold uppercase tracking-wide ${a.icon}`}>
                {p.register === "informal" ? "informal · du" : "formal · Dir"}
              </span>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ---- Scene picker: a TWO-STEP topic → photo chooser for picture mode (75 real
   exam-style photos across 15 topics). Step 1 picks a topic; step 2 picks one of
   its ~5 photos, whose id is sent to ai.converseStart(..., pictureId) on Start. ---- */
function ScenePicker({ pictures, themes, selected, onSelect, disabled }) {
  const list = Array.isArray(pictures) ? pictures : [];
  const [topic, setTopic] = useState(null);

  const titleFor = (id) =>
    (themes || []).find((t) => t.id === id)?.title_en ||
    id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  // Group photos by topic, preserving catalog order.
  const byTopic = {};
  for (const p of list) (byTopic[p.topic] ||= []).push(p);
  const topicIds = Object.keys(byTopic);

  // STEP 1 — choose a topic (cover thumbnail + photo count).
  if (!topic) {
    return (
      <div>
        <p className="text-overline font-bold text-content-subtle mb-1.5 px-0.5">Choose a topic, then a picture</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {topicIds.map((id) => (
            <Card key={id} as={motion.button} whileTap={disabled ? undefined : { scale: 0.98 }}
              padding="none" interactive={!disabled} disabled={disabled}
              onClick={() => setTopic(id)}
              className="relative overflow-hidden text-left border-border">
              <div className="aspect-[4/3] w-full bg-surface-sunken">
                <img src={byTopic[id][0].file} alt={titleFor(id)} className="w-full h-full object-cover" loading="lazy" />
              </div>
              <p className="text-overline font-bold text-content leading-tight px-2 py-1.5">
                {titleFor(id)} <span className="text-content-faint font-semibold">· {byTopic[id].length}</span>
              </p>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // STEP 2 — choose a photo within the topic.
  return (
    <div>
      <div className="flex items-center gap-2 mb-1.5 px-0.5">
        <button onClick={() => { setTopic(null); onSelect(""); }} disabled={disabled}
          className="text-overline font-bold text-secondary flex items-center gap-0.5 disabled:opacity-40">
          <ChevronLeft size={14} /> Topics
        </button>
        <p className="text-overline font-bold text-content-subtle">{titleFor(topic)}</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Picture scene">
        {byTopic[topic].map((p) => {
          const isSel = selected === p.id;
          return (
            <Card key={p.id} as={motion.button} whileTap={disabled ? undefined : { scale: 0.98 }}
              padding="none" interactive={!disabled} role="radio" aria-checked={isSel} disabled={disabled}
              onClick={() => onSelect(p.id)}
              className={`relative overflow-hidden text-left ${isSel ? "border-primary ring-2 ring-primary/40" : "border-border"} ${disabled ? "opacity-60" : ""}`}>
              <div className="aspect-[4/3] w-full bg-surface-sunken">
                <img src={p.file} alt={p.title_en || p.id} className="w-full h-full object-cover" loading="lazy" />
              </div>
              {isSel && (
                <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-pill bg-success-soft text-primary flex items-center justify-center shadow-soft">
                  <Check size={13} />
                </span>
              )}
              <p className="text-overline font-bold text-content leading-tight px-2 py-1.5">{p.title_en || p.id}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* The actionable end-of-session recap: this session's 1-3 key mistakes with
   corrections + recurring flags, what returns later, and the Fix-My-Mistakes
   hand-off (brief: "Session Recaps"). */
function RecapCard({ recap }) {
  const navigate = useNavigate();
  if (!recap) return null;
  return (
    <Card padding="md" className="space-y-3">
      <div className="flex items-center gap-3">
        <TutorAvatar mood="encouraging" size={48} />
        <b className="text-footnote text-content">What to take away</b>
      </div>
      {(recap.mistakes || []).map((mk, i) => (
        <div key={i} className="rounded-xl bg-surface-sunken px-3 py-2">
          <p className="text-caption font-bold uppercase tracking-wide text-content-subtle">
            {mk.label}
            {mk.recurring && <span className="ml-1.5 rounded-pill bg-danger-soft px-1.5 py-0.5 text-danger-press">recurring</span>}
          </p>
          <p className="mt-0.5 text-footnote">
            {mk.wrong && <span className="text-danger line-through decoration-danger/50">{mk.wrong}</span>}
            {mk.wrong && mk.correct && <span className="mx-1.5 text-content-faint">→</span>}
            {mk.correct && <span className="font-semibold text-secondary">{mk.correct}</span>}
          </p>
          {mk.note && <p className="mt-0.5 text-caption text-content-muted">{mk.note}</p>}
        </div>
      ))}
      {recap.will_return?.length > 0 && (
        <p className="text-caption text-content-muted">
          These will come back in future practice at the right time.
        </p>
      )}
      {recap.fix_due_count > 0 && (
        <Button
          variant="primary"
          size="md"
          fullWidth
          rightIcon={<ArrowRight size={18} />}
          onClick={() => navigate("/fix-mistakes")}
        >
          Fix my mistakes ({recap.fix_due_count} due)
        </Button>
      )}
    </Card>
  );
}

function HelpBtn({ icon: Icon, label, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="flex items-center gap-1 text-overline font-semibold px-3 h-9 rounded-pill bg-surface-sunken text-content-muted disabled:opacity-40">
      <Icon size={13} /> {label}
    </button>
  );
}

function Message({ m, onRetry }) {
  const [showEn, setShowEn] = useState(false);

  if (m.role === "info")
    return <p className="text-center text-overline text-content-faint italic">{m.text}</p>;

  if (m.role === "debrief")
    return (
      <Card padding="md" className="!bg-secondary-soft !border-secondary/40 whitespace-pre-wrap text-body text-content">
        <b className="text-footnote">Session debrief</b>{"\n"}{m.text}
      </Card>
    );

  if (m.role === "recap") return <RecapCard recap={m.recap} />;

  if (m.role === "user")
    return (
      <div className="flex flex-col items-end gap-1">
        {m.help ? (
          <div className="text-overline px-3 h-8 rounded-pill bg-surface-sunken text-content-subtle flex items-center gap-1"><HelpCircle size={12} /> asked for a hint</div>
        ) : (
          <div className={`max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-body whitespace-pre-wrap ${m.status === "failed" ? "bg-danger-soft text-content border border-danger" : "bg-primary text-on-primary"}`}>
            {m.text}
          </div>
        )}
        {m.fromVoice && m.status !== "failed" && <span className="text-caption text-content-faint mr-1">↑ what I heard (you confirmed)</span>}
        {m.status === "sending" && <span className="text-caption text-content-faint mr-1 flex items-center gap-1"><Loader2 size={11} className="animate-spin" /> sending…</span>}
        {m.status === "failed" && (
          <button onClick={onRetry} className="text-caption text-danger flex items-center gap-1 mr-1">
            <AlertTriangle size={12} /> {m.error || "failed"} — tap to retry
          </button>
        )}
        {m.fbLoading && <span className="text-caption text-content-faint mr-1">checking…</span>}
        {m.feedback?.correction && (
          <div className="max-w-[88%] rounded-card bg-warning-soft border border-warning text-content px-3 py-2 text-footnote">
            ✍️ {m.feedback.correction}
          </div>
        )}
        {m.feedback?.verified === false && m.feedback?.verify_note && (
          <div className="max-w-[88%] rounded-card bg-surface-sunken border border-border text-content-muted px-3 py-1.5 text-caption flex items-start gap-1.5">
            <AlertTriangle size={12} className="text-warning shrink-0 mt-0.5" />
            {m.feedback.verify_note}
          </div>
        )}
      </div>
    );

  // tutor
  return (
    <div className="flex flex-col items-start">
      <div className="max-w-[88%] rounded-2xl rounded-bl-md bg-surface border border-border px-3.5 py-2.5">
        <div className="text-callout text-content whitespace-pre-wrap" lang="lb">{m.lb}</div>
        <div className="flex gap-3 mt-1.5">
          <button onClick={() => speak(m.lb)} className="text-secondary flex items-center gap-1 text-overline"><Volume2 size={14} /> Play</button>
          <button onClick={() => speak(m.lb, 0.7)} className="text-content-subtle flex items-center gap-1 text-overline"><Turtle size={14} /> Slow</button>
          <button onClick={() => setShowEn((v) => !v)} className="text-content-subtle flex items-center gap-1 text-overline"><Languages size={14} /> EN</button>
        </div>
        {showEn && <div className="text-footnote text-content-muted mt-1.5">{m.en}</div>}
      </div>
    </div>
  );
}

/* ===================== AI LISTENING ===================== */
function ListeningView({ themes }) {
  const [themeId, setThemeId] = useState("");
  const [genre, setGenre] = useState("");
  const [ex, setEx] = useState(null);
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState({});
  const [done, setDone] = useState(null);

  const generate = async () => {
    setBusy(true); setEx(null); setAnswers({}); setDone(null);
    try {
      const e = await ai.listeningNew(themeId || null, genre || null);
      setEx(e);
      speak(e.transcript_lb);
    } catch (err) {
      setEx({ error: err.busy ? "Tutor busy — tap again." : err.message });
    }
    setBusy(false);
  };

  const answer = (qi, oi) => {
    if (answers[qi] !== undefined) return;
    const next = { ...answers, [qi]: oi };
    setAnswers(next);
    if (Object.keys(next).length === ex.questions.length) {
      const correct = ex.questions.reduce((n, q, i) => n + (next[i] === q.answer_index ? 1 : 0), 0);
      setDone({ correct, total: ex.questions.length });
      ai.listeningResult(correct, ex.questions.length, ex.level).catch(() => {});
    }
  };

  return (
    <div className="max-w-2xl mx-auto w-full px-4 py-3 space-y-4 pb-32">
      <div className="flex gap-2 flex-wrap">
        <select value={themeId} onChange={(e) => setThemeId(e.target.value)}
          className="flex-1 min-w-[120px] rounded-btn border border-border bg-surface text-content px-3 h-11 text-footnote">
          <option value="">🎲 Random theme</option>
          {(themes || []).map((t) => <option key={t.id} value={t.id}>{t.title_en}</option>)}
        </select>
        <select value={genre} onChange={(e) => setGenre(e.target.value)}
          className="flex-1 min-w-[120px] rounded-btn border border-border bg-surface text-content px-3 h-11 text-footnote">
          <option value="">🎲 Random genre</option>
          <option value="radio message">Radio message</option>
          <option value="everyday conversation">Everyday conversation</option>
          <option value="topic presentation">Topic presentation</option>
        </select>
      </div>
      <Button fullWidth size="lg" onClick={generate} loading={busy}
        leftIcon={!busy ? <RefreshCw size={18} /> : null}>
        {busy ? "Generating…" : "New listening drill"}
      </Button>

      {ex?.error && <p className="text-footnote text-danger">{ex.error}</p>}
      {ex && !ex.error && (
        <>
          <Card padding="md">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-extrabold text-content text-callout">{ex.title}</h3>
              <StatPill tone="neutral" value={`${ex.level} · ${ex.genre}`} size="sm" />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => speak(ex.transcript_lb)} leftIcon={<Volume2 size={16} />}>Play</Button>
              <Button size="sm" variant="ghost" onClick={() => speak(ex.transcript_lb, 0.7)} leftIcon={<Turtle size={15} />}>Slow</Button>
              <Transcript text={ex.transcript_lb} />
            </div>
          </Card>

          {ex.questions.map((q, qi) => (
            <Card key={qi} padding="md">
              <p className="text-content mb-2 text-footnote font-bold">{qi + 1}. {q.question_en}</p>
              <div className="space-y-2">
                {q.options_en.map((opt, oi) => {
                  const picked = answers[qi];
                  const answered = picked !== undefined;
                  const isAns = oi === q.answer_index;
                  let cls = "border-border bg-surface-sunken text-content";
                  if (answered && isAns) cls = "border-success bg-success-soft text-content";
                  else if (answered && picked === oi) cls = "border-danger bg-danger-soft text-content";
                  return (
                    <button key={oi} onClick={() => answer(qi, oi)} disabled={answered}
                      className={`block w-full text-left text-footnote rounded-btn border px-3 py-2.5 min-h-[44px] ${cls}`}>{opt}</button>
                  );
                })}
              </div>
              {answers[qi] !== undefined && <p className="text-overline text-content-muted mt-2">{q.explanation_en}</p>}
            </Card>
          ))}

          {done && (
            <Card padding="md" className="!bg-secondary-soft !border-secondary/40 text-center">
              <p className="text-subtitle font-extrabold text-content">Score: {done.correct}/{done.total}</p>
              <p className="text-footnote text-content-muted">{Math.round((done.correct / done.total) * 100)}% — keep building B1 listening!</p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function Transcript({ text }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex-1">
      <Button size="sm" variant="ghost" onClick={() => setShow((v) => !v)}>
        {show ? "Hide" : "Show"} transcript
      </Button>
      {show && <p className="text-footnote text-content-muted italic mt-2 whitespace-pre-wrap" lang="lb">{text}</p>}
    </div>
  );
}

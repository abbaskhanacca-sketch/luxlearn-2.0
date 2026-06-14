import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft, Mic, Square, Send, Volume2, ArrowRight, Check, X,
  Sparkles, WifiOff, RotateCcw,
} from 'lucide-react';
import { ScreenHeader, Card, IconButton, Button, PageLoader } from '../components/ui';
import { TutorAvatar } from '../components/avatar/TutorAvatar';
import { ai, speak } from '../utils/aiApi';
import { useProgressStore } from '../stores/useProgressStore';

/**
 * FixMistakesPage — the adaptive mistake-review session (route "/fix-mistakes").
 *
 * A short active-recall drill (5-8 items) built by the backend from the weak
 * spots that are DUE in the spaced-review schedule. The loop per item follows
 * the brief: prompt → the learner PRODUCES an answer (typed, or mic → editable
 * draft they confirm) → server grades → on a miss the avatar gives ONE gentle
 * correction ("You said X. In Luxembourgish, say Y.") and the learner must
 * actively retry — with an easier multiple-choice step only when still stuck.
 * First attempts are recorded in the shared ledger; retries are practice only.
 * Ends with the recap: independent / with help / still practising / improving /
 * resolved / when the next review is due.
 */

const MOOD_BY_PHASE = {
  answer: 'listening',
  grading: 'thinking',
  retry: 'correcting',
  choices: 'encouraging',
  solved: 'celebrating',
  solvedHelp: 'encouraging',
  unchecked: 'listening',
};

const CATEGORY_META = {
  grammar: { label: 'Grammar', cls: 'bg-primary/15 text-primary' },
  discourse: { label: 'Speaking', cls: 'bg-accent/15 text-accent' },
  vocabulary: { label: 'Vocabulary', cls: 'bg-secondary/15 text-secondary' },
  picture: { label: 'Picture', cls: 'bg-warning-soft text-warning-press' },
};

export function FixMistakesPage() {
  const navigate = useNavigate();
  const { awardXp, updateStreak } = useProgressStore();

  const [session, setSession] = useState(undefined); // undefined=loading, null=offline
  const [items, setItems] = useState([]);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState('answer');
  const [draft, setDraft] = useState('');
  const [result, setResult] = useState(null);     // last /attempt response
  const [attemptNo, setAttemptNo] = useState(1);
  const [error, setError] = useState(null);
  const [recap, setRecap] = useState(null);
  const [outcomes, setOutcomes] = useState({});    // item_id -> 'independent'|'help'|'missed'|'unchecked'

  /* mic — same pattern as TutorPage: transcript fills an EDITABLE draft the
     learner confirms, so uncertain speech recognition is never auto-graded. */
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const rec = useRef(null);

  const item = items[idx];

  useEffect(() => {
    let alive = true;
    ai.fixStart()
      .then((d) => {
        if (!alive) return;
        setSession(d.session_id);
        setItems(d.items || []);
      })
      .catch(() => alive && setSession(null));
    return () => { alive = false; };
  }, []);

  const finish = useCallback(async (finalOutcomes) => {
    setPhase('grading');
    try {
      const r = await ai.fixEnd(session);
      setRecap(r);
      const xp = (r.independent?.length || 0) * 10 + (r.with_help?.length || 0) * 5;
      if (xp > 0) awardXp(xp);
      updateStreak();
    } catch {
      // Build a local recap from what we saw — the ledger writes already happened.
      const vals = Object.entries(finalOutcomes);
      setRecap({
        independent: vals.filter(([, v]) => v === 'independent').map(([k]) => ({ label: itemLabel(k) })),
        with_help: vals.filter(([, v]) => v === 'help').map(([k]) => ({ label: itemLabel(k) })),
        missed: vals.filter(([, v]) => v === 'missed').map(([k]) => ({ label: itemLabel(k) })),
        unchecked: [], improving: [], resolved: [], next_due: null, due_remaining: 0,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, awardXp, updateStreak, items]);

  const itemLabel = (itemId) => items.find((i) => i.item_id === itemId)?.label || itemId;

  const next = useCallback((outcome) => {
    const newOutcomes = { ...outcomes, [item.item_id]: outcome };
    setOutcomes(newOutcomes);
    setDraft('');
    setResult(null);
    setError(null);
    setAttemptNo(1);
    if (idx + 1 < items.length) {
      setIdx(idx + 1);
      setPhase('answer');
    } else {
      finish(newOutcomes);
    }
  }, [outcomes, item, idx, items.length, finish]);

  const submit = useCallback(async (answer, viaChoice = false) => {
    if (!answer.trim() || !item) return;
    setError(null);
    const prevPhase = phase;
    setPhase('grading');
    try {
      const r = await ai.fixAttempt(session, item.item_id, answer, attemptNo, viaChoice);
      setResult(r);
      setAttemptNo((n) => n + 1);
      if (r.correct === true) {
        setPhase(attemptNo === 1 && !viaChoice ? 'solved' : 'solvedHelp');
      } else if (r.correct === false) {
        setDraft('');
        // After the explain step the learner must produce the form; offer the
        // easier multiple-choice step only when a retry already failed.
        setPhase(attemptNo >= 2 && r.choices ? 'choices' : 'retry');
      } else {
        setPhase('unchecked');
      }
    } catch (e) {
      // A failed request never loses the learner's input (brief: resilient).
      setError(e.busy ? 'The tutor is busy — your answer is kept, tap send to retry.' : e.message);
      setPhase(prevPhase);
    }
  }, [item, session, attemptNo, phase]);

  /* mic helpers */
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
      media.onstop = async () => {
        const blob = new Blob(rec.current.chunks, { type: media.mimeType || 'audio/webm' });
        setTranscribing(true);
        try {
          const text = await ai.asr(blob);
          setDraft(text || '');
        } catch {
          setError("Couldn't transcribe — type your answer instead.");
        }
        setTranscribing(false);
      };
      media.start();
      setRecording(true);
    } catch {
      setError('Microphone blocked. On a phone, open the app over HTTPS (Tailscale).');
    }
  };

  /* ---------- render states ---------- */

  if (session === undefined) return <PageLoader />;

  if (session === null) {
    return (
      <Shell navigate={navigate}>
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-secondary/15 text-secondary">
            <WifiOff size={26} />
          </div>
          <h2 className="text-subtitle font-extrabold text-content">Tutor engine offline</h2>
          <p className="mx-auto mt-1 max-w-sm text-footnote text-content-muted">
            Start the local server (./run.sh) to review your mistakes.
          </p>
        </Card>
      </Shell>
    );
  }

  if (recap) return <RecapScreen recap={recap} navigate={navigate} />;

  if (!items.length) {
    return (
      <Shell navigate={navigate}>
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-2 flex justify-center">
            <TutorAvatar mood="celebrating" size={96} label="Lëtzi celebrating" />
          </div>
          <h2 className="text-subtitle font-extrabold text-content">Nothing due — all caught up!</h2>
          <p className="mx-auto mt-1 max-w-sm text-footnote text-content-muted">
            Mistakes from lessons, flashcards, the tutor and mock exams collect here
            and come back at the right time. Keep practising!
          </p>
          <div className="mt-5">
            <Button variant="secondary" size="md" onClick={() => navigate('/tutor')}>
              Practise with the tutor
            </Button>
          </div>
        </Card>
      </Shell>
    );
  }

  const cat = CATEGORY_META[item.category] || { label: item.category, cls: 'bg-surface-sunken text-content-muted' };
  const mood = MOOD_BY_PHASE[phase] || 'listening';
  const bubble = bubbleText(phase, result, item);

  return (
    <Shell navigate={navigate} progress={`${idx + 1} / ${items.length}`}>
      {/* avatar + speech bubble */}
      <div className="flex items-end gap-3">
        <TutorAvatar mood={mood} size={84} label={`Lëtzi is ${mood}`} />
        {bubble && (
          <div className="relative mb-3 flex-1 rounded-2xl rounded-bl-sm bg-surface-raised px-4 py-3 shadow-soft border border-border">
            <p className="text-footnote leading-relaxed text-content">{bubble}</p>
          </div>
        )}
      </div>

      <Card padding="lg" className="mt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-pill px-2 py-0.5 text-caption font-bold ${cat.cls}`}>{cat.label}</span>
          <span className="rounded-pill bg-surface-sunken px-2 py-0.5 text-caption font-bold text-content-subtle">
            {item.why}
          </span>
        </div>

        <h2 className="mt-3 text-subtitle font-extrabold text-content">{item.label}</h2>
        <p className="mt-1 text-body text-content">{item.prompt_en}</p>

        {item.context_lb && (
          <p className="mt-2 text-body">
            <span className="text-danger line-through decoration-danger/50">{item.context_lb}</span>
            {item.context_en && (
              <span className="ml-2 text-footnote text-content-muted">{item.context_en}</span>
            )}
          </p>
        )}

        {item.picture?.file && (
          <img
            src={item.picture.file}
            alt={item.picture.title_en || 'Picture to describe'}
            className="mt-3 w-full rounded-xl object-cover max-h-64"
          />
        )}

        {/* correction panel after a miss */}
        {(phase === 'retry' || phase === 'choices') && result?.explain && (
          <div className="mt-4 rounded-xl bg-warning-soft px-4 py-3">
            <p className="text-footnote font-semibold text-warning-press">{result.explain}</p>
            {result.note && <p className="mt-1 text-caption text-content-muted">{result.note}</p>}
            {result.expected && (
              <button
                type="button"
                onClick={() => speak(result.expected)}
                className="mt-2 inline-flex h-11 items-center gap-1.5 rounded-pill bg-surface px-3 text-footnote font-bold text-secondary"
              >
                <Volume2 size={16} /> Hear it
              </button>
            )}
          </div>
        )}

        {/* unchecked note (honesty: never graded, never recorded) */}
        {phase === 'unchecked' && (
          <div className="mt-4 rounded-xl bg-surface-sunken px-4 py-3">
            <p className="text-footnote text-content-muted">{result?.note || "Couldn't check this one — it won't be counted."}</p>
          </div>
        )}

        {/* solved panel */}
        {(phase === 'solved' || phase === 'solvedHelp') && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-3" role="status">
            <Check size={18} className="shrink-0 text-primary" />
            <p className="text-footnote font-semibold text-content">
              {phase === 'solved'
                ? 'Richteg — recalled it yourself!'
                : "Got there — we'll practise this one again soon."}
            </p>
          </div>
        )}

        {/* input area */}
        {(phase === 'answer' || phase === 'retry' || phase === 'grading') && (
          <div className="mt-4">
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    submit(draft);
                  }
                }}
                rows={2}
                placeholder={phase === 'retry' ? 'Now say or type the correct form…' : 'Answer in Luxembourgish…'}
                aria-label="Your answer in Luxembourgish"
                className="min-h-[56px] flex-1 resize-none rounded-xl border border-border bg-surface px-3 py-2.5 text-body text-content outline-none focus:border-primary"
                disabled={phase === 'grading'}
              />
              <IconButton
                label={recording ? 'Stop recording' : 'Answer by voice'}
                size="lg"
                variant="soft"
                className={recording ? '!bg-danger !text-white' : ''}
                onClick={toggleMic}
                disabled={phase === 'grading' || transcribing}
              >
                {recording ? <Square size={20} /> : <Mic size={20} />}
              </IconButton>
              <IconButton
                label="Send answer"
                size="lg"
                variant="primary"
                onClick={() => submit(draft)}
                disabled={phase === 'grading' || transcribing || !draft.trim()}
              >
                <Send size={20} />
              </IconButton>
            </div>
            {transcribing && <p className="mt-1.5 text-caption text-content-muted">Transcribing… check the text before sending.</p>}
            {error && <p className="mt-1.5 text-caption font-semibold text-danger" role="alert">{error}</p>}
          </div>
        )}

        {/* easier step: pick the correct form, then move on */}
        {phase === 'choices' && result?.choices && (
          <div className="mt-4">
            <p className="text-footnote font-semibold text-content-muted">Still tricky — pick the correct form:</p>
            <div className="mt-2 grid gap-2">
              {result.choices.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => submit(c, true)}
                  className="h-12 rounded-xl border border-border bg-surface px-4 text-left text-body font-semibold text-content active:scale-[0.99]"
                >
                  {c}
                </button>
              ))}
            </div>
            {error && <p className="mt-1.5 text-caption font-semibold text-danger" role="alert">{error}</p>}
          </div>
        )}

        {/* next */}
        {(phase === 'solved' || phase === 'solvedHelp' || phase === 'unchecked') && (
          <div className="mt-4">
            <Button
              variant="primary"
              size="md"
              fullWidth
              rightIcon={<ArrowRight size={18} />}
              onClick={() => next(phase === 'solved' ? 'independent' : phase === 'unchecked' ? 'unchecked' : 'help')}
            >
              {idx + 1 < items.length ? 'Next' : 'Finish & see recap'}
            </Button>
          </div>
        )}

        {/* skip a stuck item without poisoning the ledger twice */}
        {(phase === 'answer' || phase === 'retry') && (
          <div className="mt-2 text-center">
            <button
              type="button"
              onClick={() => next(attemptNo > 1 ? 'missed' : 'unchecked')}
              className="h-11 px-3 text-caption font-bold text-content-subtle"
            >
              Skip this one
            </button>
          </div>
        )}
      </Card>
    </Shell>
  );
}

function bubbleText(phase, result, item) {
  switch (phase) {
    case 'answer':
      return item?.kind === 'picture_prompt'
        ? 'Take a look — tell me about it in Lëtzebuergesch.'
        : 'Dës kenns du! You can do this one.';
    case 'grading':
      return 'Hmm, let me check…';
    case 'retry':
      return 'Kee Problem — everyone slips. Now you say it.';
    case 'choices':
      return "Let's make it easier — which one is right?";
    case 'solved':
      return 'Super! You got it on your own. 🎉';
    case 'solvedHelp':
      return 'Gutt gemaach — next time from memory!';
    case 'unchecked':
      return "I couldn't check that one, so it won't count against you.";
    default:
      return '';
  }
}

function Shell({ children, navigate, progress }) {
  return (
    <div>
      <ScreenHeader
        title="Fix my mistakes"
        subtitle={progress ? `Mistake review · ${progress}` : 'Your mistakes, back at the right time'}
        left={
          <IconButton label="Back" variant="ghost" onClick={() => navigate(-1)}>
            <ChevronLeft size={22} />
          </IconButton>
        }
      />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">{children}</main>
    </div>
  );
}

function RecapList({ title, entries, tone, icon }) {
  if (!entries?.length) return null;
  return (
    <div>
      <p className={`flex items-center gap-1.5 text-caption font-bold uppercase tracking-wide ${tone}`}>
        {icon} {title}
      </p>
      <ul className="mt-1 space-y-1">
        {entries.map((e, i) => (
          <li key={i} className="text-footnote text-content">
            {e.label}
            {e.streak ? <span className="text-content-subtle"> · {e.streak}/3 correct</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RecapScreen({ recap, navigate }) {
  const nextDue = recap.next_due ? new Date(recap.next_due) : null;
  return (
    <Shell navigate={navigate}>
      <Card padding="lg" className="text-center">
        <div className="mx-auto mb-2 flex justify-center">
          <TutorAvatar
            mood={recap.independent?.length ? 'celebrating' : 'encouraging'}
            size={96}
            label="Lëtzi"
          />
        </div>
        <h2 className="text-subtitle font-extrabold text-content">Session recap</h2>
        <p className="mt-1 text-footnote text-content-muted">
          {recap.independent?.length || 0} recalled on your own
          {recap.with_help?.length ? ` · ${recap.with_help.length} with help` : ''}
          {recap.missed?.length ? ` · ${recap.missed.length} still tricky` : ''}
        </p>
      </Card>

      <Card padding="lg" className="space-y-4">
        <RecapList title="Corrected on your own" entries={recap.independent} tone="text-primary" icon={<Check size={13} />} />
        <RecapList title="Needed a hint" entries={recap.with_help} tone="text-secondary" icon={<RotateCcw size={13} />} />
        <RecapList title="Still needs practice" entries={recap.missed} tone="text-danger" icon={<X size={13} />} />
        <RecapList title="Improving" entries={recap.improving} tone="text-accent" icon={<Sparkles size={13} />} />
        <RecapList title="Resolved" entries={recap.resolved} tone="text-primary" icon={<Check size={13} />} />
        {nextDue && (
          <p className="text-footnote text-content-muted">
            Next review due {nextDue.toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })}.
          </p>
        )}
      </Card>

      <div className="flex gap-2">
        {recap.due_remaining > 0 && (
          <Button variant="secondary" size="md" fullWidth onClick={() => window.location.reload()}>
            Review {recap.due_remaining} more
          </Button>
        )}
        <Button variant="primary" size="md" fullWidth onClick={() => navigate('/')}>
          Done
        </Button>
      </div>
    </Shell>
  );
}

export default FixMistakesPage;

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft, Music, Music2, Volume2, VolumeX, Mic2, ArrowRight, Check, X, Send,
} from 'lucide-react';
import { ScreenHeader, Card, IconButton, Button } from '../components/ui';
import { TutorAvatar } from '../components/avatar/TutorAvatar';
import { speak } from '../utils/aiApi';
import { playPhraseAudio, stopAudio } from '../utils/audioUtils';
import { reportCardRating } from '../utils/weakSpots';
import { useProgressStore } from '../stores/useProgressStore';
import { useSingingStore } from '../stores/useSingingStore';
import PACK from '../data/singingCards.json';
import data from '../data/data.json';

/**
 * SingingPage — the singing-flashcards pilot (route "/sing").
 *
 * Implements the brief's singing learning loop per card:
 *   1. SEE     the action scene + English meaning
 *   2. HEAR    the sung sentence (target word highlighted) — or the spoken
 *              sentence for cards in the "spoken" A/B condition / music off
 *   3. SING    along on replay (controls: Listen · Sing along · Spoken version)
 *   4. REMOVE  support: text hidden, music stopped, only the scene remains
 *   5. RECALL  the learner produces the target (typing; mic optional later)
 *   6. CORRECT concise feedback + a mandatory active retry on a miss
 *   7. SCHEDULE wrong answers into the SAME SRS + mistake ledger as the rest
 *              of the app (updateCardProgress + reportCardRating)
 *   8. TRANSFER happens via the normal flashcard/review/tutor flows
 *
 * Resilience: a missing song file silently falls back to the spoken sentence
 * (LOD human audio when the sentence is verbatim in data.json, else local
 * TTS). Music can be disabled entirely; every card keeps a spoken version.
 */

const SESSION_SIZE = 8;

const norm = (t) =>
  (t || '')
    .toLowerCase()
    .replace(/[.,!?;:"'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const ARTICLES = new Set(['de', 'den', 'dem', 'der', "d'", 'd', 'eng', 'en', 'e', 'ee', 'sech']);

const stripArticles = (t) => {
  const toks = norm(t).replace(/d'/g, "d' ").split(' ').filter(Boolean);
  while (toks.length > 1 && ARTICLES.has(toks[0].replace("'", ''))) toks.shift();
  return toks.join(' ');
};

/** Lenient deterministic match for the recall step. */
function answerMatches(expected, answer) {
  const e = norm(expected);
  const a = norm(answer);
  if (!e || !a) return false;
  if (e === a) return true;
  if (a.includes(e)) return true;
  return stripArticles(e) === stripArticles(a) && stripArticles(e).length > 0;
}

/** Render the sentence with the target tokens highlighted. */
function Sentence({ card, hidden }) {
  if (hidden) return null;
  const hi = (card.highlight || []).map((h) => norm(h));
  return (
    <p className="text-title font-extrabold leading-relaxed text-content" lang="lb">
      {card.sentence_lb.split(' ').map((w, i) => {
        const isTarget = hi.includes(norm(w));
        return (
          <span key={i} className={isTarget ? 'text-accent underline decoration-accent/50 decoration-4 underline-offset-4' : ''}>
            {w}{' '}
          </span>
        );
      })}
    </p>
  );
}

export function SingingPage() {
  const navigate = useNavigate();
  const { updateCardProgress, cardProgress, awardXp, updateStreak } = useProgressStore();
  const { musicEnabled, toggleMusic, attempts, logAttempt, lastAttemptAt, recallStats } =
    useSingingStore();

  const [sessionCards, setSessionCards] = useState(null); // null = landing
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState('see'); // see | hear | recall | fix | done-card
  const [draft, setDraft] = useState('');
  const [firstTry, setFirstTry] = useState(true);
  const [wasWrong, setWasWrong] = useState(false);
  const [results, setResults] = useState([]); // {id, correctFirstTry}
  const [finished, setFinished] = useState(false);
  const [audioNote, setAudioNote] = useState(null);
  const songRef = useRef(null);

  const card = sessionCards?.[idx];

  // stop any audio when leaving the page
  useEffect(() => () => { songRef.current?.pause(); stopAudio(); }, []);

  const playSpoken = useCallback(async (c) => {
    songRef.current?.pause();
    // LOD human audio when the sentence is verbatim in data.json, else local TTS.
    const ok = c.lod ? await playPhraseAudio(c.sentence_lb) : false;
    if (!ok) await speak(c.sentence_lb);
  }, []);

  const playSung = useCallback(async (c) => {
    if (!(musicEnabled && c.condition === 'song')) {
      playSpoken(c);
      return;
    }
    songRef.current?.pause();
    stopAudio();
    const a = new Audio(`/songs/${c.id}.wav`);
    songRef.current = a;
    a.onerror = () => { setAudioNote('Song not available — playing the spoken version.'); playSpoken(c); };
    try {
      await a.play();
    } catch {
      setAudioNote('Song not available — playing the spoken version.');
      playSpoken(c);
    }
  }, [musicEnabled, playSpoken]);

  const startSession = useCallback(() => {
    // Prioritise never-practised cards, then the least recently practised.
    const sorted = [...PACK.cards].sort((a, b) => {
      const la = lastAttemptAt(a.id) ?? 0;
      const lb = lastAttemptAt(b.id) ?? 0;
      return la - lb;
    });
    setSessionCards(sorted.slice(0, SESSION_SIZE));
    setIdx(0);
    setPhase('see');
    setResults([]);
    setFinished(false);
    setDraft('');
    setFirstTry(true);
    setWasWrong(false);
  }, [lastAttemptAt]);

  const toHear = useCallback(() => {
    setPhase('hear');
    playSung(card);
  }, [card, playSung]);

  const toRecall = useCallback(() => {
    // REMOVE SUPPORT: stop the music, hide the text (brief step 4).
    songRef.current?.pause();
    stopAudio();
    setPhase('recall');
  }, []);

  const submitRecall = useCallback(() => {
    if (!draft.trim() || !card) return;
    const correct = answerMatches(card.target_lb, draft);
    const dataCard = data.vocabulary.find((v) => v.id === card.cardId);

    if (firstTry) {
      // SCHEDULE (brief step 7): same SRS ladder + same mistake ledger as the
      // rest of the app — wrong answers come back via Review/Fix-My-Mistakes.
      logAttempt({ id: card.id, cardId: card.cardId, correct, firstTry: true, condition: card.condition });
      reportCardRating(dataCard, correct ? 'good' : 'hard', cardProgress[card.cardId]?.rating);
      updateCardProgress(card.cardId, correct ? 'good' : 'hard');
      setFirstTry(false);
    }

    if (correct) {
      setResults((r) => [...r, { id: card.id, correctFirstTry: !wasWrong }]);
      setPhase('done-card');
    } else {
      setWasWrong(true);
      setDraft('');
      setPhase('fix');
      playSpoken(card); // hear the natural pronunciation with the correction
    }
  }, [draft, card, firstTry, wasWrong, cardProgress, logAttempt, updateCardProgress, playSpoken]);

  const submitFix = useCallback(() => {
    // The retry only counts when the learner actually produced the form.
    if (!answerMatches(card.target_lb, draft)) {
      setDraft('');
      return;
    }
    setResults((r) => [...r, { id: card.id, correctFirstTry: false }]);
    setPhase('done-card');
  }, [card, draft]);

  const nextCard = useCallback(() => {
    setDraft('');
    setFirstTry(true);
    setWasWrong(false);
    setAudioNote(null);
    if (idx + 1 < sessionCards.length) {
      setIdx(idx + 1);
      setPhase('see');
    } else {
      const correct = results.filter((r) => r.correctFirstTry).length;
      awardXp(correct * 10 + (results.length - correct) * 4);
      updateStreak();
      setFinished(true);
    }
  }, [idx, sessionCards, results, awardXp, updateStreak]);

  /* ---------------- landing ---------------- */
  if (!sessionCards) {
    const day = recallStats(24 * 3600 * 1000);
    const week = recallStats(7 * 24 * 3600 * 1000);
    const pct = (b) => (b.n ? Math.round((b.correct / b.n) * 100) + '%' : '—');
    return (
      <Shell navigate={navigate}>
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-2 flex justify-center">
            <TutorAvatar mood="greeting" size={96} label="Lëtzi ready to sing" />
          </div>
          <h2 className="text-subtitle font-extrabold text-content">Singing cards</h2>
          <p className="mx-auto mt-1 max-w-sm text-footnote text-content-muted">
            {PACK.cards.length} daily-routine words from Chapter 6. See the action, hear the
            little song, sing along — then say it yourself with no music.
          </p>
          <p className="mt-2 text-caption text-content-subtle">
            Pilot content — sentences await native-speaker review.
          </p>
          <div className="mt-5 flex flex-col items-center gap-2">
            <Button variant="primary" size="lg" onClick={startSession} leftIcon={<Music size={18} />}>
              Start ({Math.min(SESSION_SIZE, PACK.cards.length)} cards)
            </Button>
            <button
              type="button"
              onClick={toggleMusic}
              aria-pressed={musicEnabled}
              className="mt-1 inline-flex h-11 items-center gap-2 rounded-pill bg-surface-sunken px-4 text-footnote font-bold text-content-muted"
            >
              {musicEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              Music {musicEnabled ? 'on' : 'off'}
            </button>
          </div>
        </Card>

        {attempts.length > 0 && (
          <Card padding="lg">
            <h3 className="text-callout font-extrabold text-content">Your pilot stats</h3>
            <p className="mt-0.5 text-caption text-content-subtle">
              First-attempt recall · song vs spoken cards
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div />
              <p className="text-caption font-bold uppercase text-accent">🎵 Song</p>
              <p className="text-caption font-bold uppercase text-secondary">🗣 Spoken</p>
              {[['All', recallStats(0)], ['After 24 h', day], ['After 7 days', week]].map(([label, s]) => (
                <FragmentRow key={label} label={label} song={pct(s.song)} spoken={pct(s.spoken)} />
              ))}
            </div>
            <p className="mt-3 text-caption text-content-faint">
              {attempts.length} recall attempts logged on this device.
            </p>
          </Card>
        )}
      </Shell>
    );
  }

  /* ---------------- session recap ---------------- */
  if (finished) {
    const firstTryOk = results.filter((r) => r.correctFirstTry).length;
    return (
      <Shell navigate={navigate}>
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-2 flex justify-center">
            <TutorAvatar mood={firstTryOk > results.length / 2 ? 'celebrating' : 'encouraging'} size={96} label="Lëtzi" />
          </div>
          <h2 className="text-subtitle font-extrabold text-content">
            {firstTryOk} / {results.length} recalled without help
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-footnote text-content-muted">
            Missed words go into your normal review and Fix-My-Mistakes — they'll come
            back without the melody, so the words stick, not just the tune.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="secondary" size="md" onClick={startSession}>Sing again</Button>
            <Button variant="primary" size="md" onClick={() => navigate('/')}>Done</Button>
          </div>
        </Card>
      </Shell>
    );
  }

  /* ---------------- card loop ---------------- */
  const isSong = musicEnabled && card.condition === 'song';

  return (
    <Shell navigate={navigate} progress={`${idx + 1} / ${sessionCards.length}`}>
      <Card padding="lg" className="text-center">
        {/* the action scene — communicates meaning without text */}
        <div role="img" aria-label={card.image_alt} className="mx-auto text-[64px] leading-none" style={{ filter: 'saturate(1.1)' }}>
          {card.scene}
        </div>
        <p className="mt-2 text-body font-semibold text-content-muted">{card.target_en}</p>

        {phase === 'see' && (
          <div className="mt-5">
            <Button variant="primary" size="lg" fullWidth onClick={toHear}
              leftIcon={isSong ? <Music2 size={18} /> : <Volume2 size={18} />}>
              {isSong ? 'Hear the song' : 'Hear the sentence'}
            </Button>
          </div>
        )}

        {phase === 'hear' && (
          <div className="mt-4 space-y-4">
            <Sentence card={card} />
            <p className="text-footnote text-content-muted">{card.sentence_en}</p>
            {audioNote && <p className="text-caption text-content-subtle">{audioNote}</p>}
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="secondary" size="md" onClick={() => playSung(card)} leftIcon={isSong ? <Music2 size={16} /> : <Volume2 size={16} />}>
                Listen
              </Button>
              {isSong && (
                <Button variant="secondary" size="md" onClick={() => playSung(card)} leftIcon={<Mic2 size={16} />}>
                  Sing along
                </Button>
              )}
              <Button variant="ghost" size="md" onClick={() => playSpoken(card)} leftIcon={<Volume2 size={16} />}>
                Spoken version
              </Button>
            </div>
            <Button variant="primary" size="lg" fullWidth onClick={toRecall} rightIcon={<ArrowRight size={18} />}>
              I'm ready — quiz me
            </Button>
          </div>
        )}

        {(phase === 'recall' || phase === 'fix') && (
          <div className="mt-4 space-y-3 text-left">
            {phase === 'recall' ? (
              <p className="text-footnote text-content-muted text-center">
                No music, no text — what is “{card.target_en}” in Luxembourgish?
              </p>
            ) : (
              <div className="rounded-xl bg-warning-soft px-4 py-3" role="alert">
                <p className="text-footnote font-semibold text-warning-press">
                  Bal! It's “{card.target_lb}”. Type it once to lock it in:
                </p>
                <button
                  type="button"
                  onClick={() => playSpoken(card)}
                  className="mt-1.5 inline-flex h-11 items-center gap-1.5 rounded-pill bg-surface px-3 text-footnote font-bold text-secondary"
                >
                  <Volume2 size={16} /> Hear it again
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (phase === 'recall' ? submitRecall() : submitFix())}
                placeholder="Type it in Luxembourgish…"
                aria-label="Your answer in Luxembourgish"
                autoCapitalize="none"
                autoCorrect="off"
                className="h-12 flex-1 rounded-xl border border-border bg-surface px-3 text-body text-content outline-none focus:border-primary"
              />
              <IconButton
                label="Check answer"
                size="lg"
                variant="primary"
                onClick={phase === 'recall' ? submitRecall : submitFix}
                disabled={!draft.trim()}
              >
                <Send size={20} />
              </IconButton>
            </div>
          </div>
        )}

        {phase === 'done-card' && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-center gap-2 rounded-xl bg-primary/10 px-4 py-3" role="status">
              {wasWrong ? <X size={18} className="text-warning" /> : <Check size={18} className="text-primary" />}
              <p className="text-footnote font-semibold text-content">
                {wasWrong
                  ? `“${card.target_lb}” — it'll come back for another go.`
                  : `Richteg! “${card.target_lb}”`}
              </p>
            </div>
            <Sentence card={card} />
            <Button variant="primary" size="lg" fullWidth onClick={nextCard} rightIcon={<ArrowRight size={18} />}>
              {idx + 1 < sessionCards.length ? 'Next card' : 'Finish'}
            </Button>
          </div>
        )}
      </Card>

      {card.needs_review && (
        <p className="text-center text-caption text-content-faint">
          Pilot sentence — pending native-speaker review
        </p>
      )}
    </Shell>
  );
}

function FragmentRow({ label, song, spoken }) {
  return (
    <>
      <p className="text-footnote font-semibold text-content-muted text-left">{label}</p>
      <p className="text-footnote font-extrabold text-content tabular-nums">{song}</p>
      <p className="text-footnote font-extrabold text-content tabular-nums">{spoken}</p>
    </>
  );
}

function Shell({ children, navigate, progress }) {
  return (
    <div>
      <ScreenHeader
        title="Singing cards"
        subtitle={progress ? `Sing it, then say it · ${progress}` : 'Words that stick'}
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

export default SingingPage;

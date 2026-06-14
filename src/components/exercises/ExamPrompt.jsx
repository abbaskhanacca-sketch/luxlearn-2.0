import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Volume2,
  Loader2,
  CheckCircle2,
  MessageCircleQuestion,
  ListChecks,
  WifiOff,
  ArrowRight,
} from 'lucide-react';
import { VoiceRecorder } from '../VoiceRecorder';
import { Button } from '../ui';
import { playPhraseAudio } from '../../utils/audioUtils';
import { ai } from '../../utils/aiApi';

/**
 * ExamPrompt — a NON-GRADED oral-exam rehearsal card.
 *
 * Shows an exam question (lb + en), an optional model-answer scaffold, and any
 * follow-up questions, then lets the learner *say their answer aloud* using the
 * same ASR-or-skip pattern as SpeakExercise. It is deliberately NON-PUNITIVE:
 *   - there is no vocabId, so SRS never runs;
 *   - it ALWAYS calls onAnswer(true), so it can never cost a heart;
 *   - if the speech engine is offline, the learner can simply Continue.
 *
 * Exercise shape:
 *   {
 *     type: "exam_prompt",
 *     question: { lb, en },
 *     follow_ups?: [{ lb, en } | string],
 *     scaffold?: string[]   // bullet structure for the model answer
 *   }
 *
 * Props: { exercise, onAnswer } — the shared exercise contract.
 */
export function ExamPrompt({ exercise, onAnswer }) {
  const [phase, setPhase] = useState('idle'); // idle | scoring | result | error
  const [heard, setHeard] = useState('');

  const question = exercise.question || {};
  const scaffold = Array.isArray(exercise.scaffold) ? exercise.scaffold : [];
  const followUps = Array.isArray(exercise.follow_ups)
    ? exercise.follow_ups
    : [];

  // Always non-punitive: report correct so a heart is never lost on speech.
  const advance = (heardText) =>
    setTimeout(() => onAnswer(true, heardText || '(spoken)', question.lb), 1200);

  const handleRecording = async (blob) => {
    setPhase('scoring');
    try {
      const text = await ai.asr(blob);
      setHeard(text || '');
      setPhase('result');
      advance(text);
    } catch {
      setPhase('error');
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <p className="mb-2 flex items-center gap-1.5 text-footnote font-medium text-content-subtle">
        <MessageCircleQuestion size={15} aria-hidden="true" /> Exam question
      </p>

      {/* Question lb + listen */}
      <div className="mb-1 flex items-start gap-3">
        <h2 className="text-title font-extrabold text-content" lang="lb">
          {question.lb}
        </h2>
        {question.lb && (
          <button
            type="button"
            onClick={() => playPhraseAudio(question.lb)}
            className="mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-pill text-secondary transition-colors hover:bg-secondary-soft"
            aria-label="Listen to the question"
          >
            <Volume2 size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {question.en && (
        <p className="mb-5 text-footnote text-content-subtle">{question.en}</p>
      )}

      {/* Model-answer scaffold */}
      {scaffold.length > 0 && (
        <div className="mb-4 rounded-card border border-border bg-surface-sunken p-4">
          <p className="mb-2 flex items-center gap-1.5 text-overline font-extrabold uppercase tracking-wide text-content-subtle">
            <ListChecks size={14} aria-hidden="true" /> Structure your answer
          </p>
          <ul className="space-y-1.5">
            {scaffold.map((step, i) => (
              <li
                key={i}
                className="flex gap-2 text-body text-content-muted"
              >
                <span className="font-bold text-accent tabular-nums">
                  {i + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Follow-up questions the examiner might ask */}
      {followUps.length > 0 && (
        <div className="mb-4">
          <p className="mb-1.5 text-overline font-extrabold uppercase tracking-wide text-content-subtle">
            They might also ask
          </p>
          <ul className="space-y-1">
            {followUps.map((f, i) => {
              const lb = typeof f === 'string' ? f : f?.lb;
              const en = typeof f === 'string' ? null : f?.en;
              return (
                <li key={i} className="text-footnote text-content-muted">
                  <span lang="lb">{lb}</span>
                  {en && (
                    <span className="text-content-faint"> — {en}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Say-it-aloud — non-punitive, reuses SpeakExercise's ASR-or-skip pattern */}
      <div className="mt-auto flex flex-col items-center gap-3 pt-6">
        {(phase === 'idle' || phase === 'result') && (
          <VoiceRecorder onRecordingComplete={handleRecording} />
        )}

        {phase === 'idle' && (
          <p className="text-footnote text-content-subtle">
            Say your answer aloud — this never costs a heart.
          </p>
        )}

        {phase === 'scoring' && (
          <div className="flex items-center gap-2 text-content-subtle">
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />{' '}
            Listening…
          </div>
        )}

        {phase === 'result' && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-card border border-success/40 bg-success-soft px-4 py-3 text-center"
          >
            <p className="flex items-center justify-center gap-1.5 font-bold text-success-press">
              <CheckCircle2 size={18} aria-hidden="true" /> Nice — you said it
              aloud!
            </p>
            {heard && (
              <p className="mt-1 text-footnote text-content-muted">
                Heard: <span lang="lb">“{heard}”</span>
              </p>
            )}
          </motion.div>
        )}

        {phase === 'error' && (
          <div className="text-center">
            <div className="mb-3 flex items-center justify-center gap-2 text-content-subtle">
              <WifiOff size={18} aria-hidden="true" /> Speech engine unavailable
            </div>
            <p className="mx-auto mb-4 max-w-xs text-caption text-content-faint">
              Speaking needs the local tutor engine running. You can continue
              for now.
            </p>
          </div>
        )}

        {/* Skip / Continue — always available, never punitive */}
        {phase !== 'scoring' && phase !== 'result' && (
          <Button
            variant={phase === 'error' ? 'primary' : 'ghost'}
            size={phase === 'error' ? 'lg' : 'md'}
            fullWidth={phase === 'error'}
            rightIcon={
              phase === 'error' ? (
                <ArrowRight size={20} aria-hidden="true" />
              ) : null
            }
            onClick={() => onAnswer(true, '(skipped)', question.lb)}
          >
            {phase === 'error' ? 'Continue' : 'Skip for now'}
          </Button>
        )}
      </div>
    </div>
  );
}

export default ExamPrompt;

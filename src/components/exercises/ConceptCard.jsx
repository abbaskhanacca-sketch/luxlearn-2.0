import { useNavigate } from 'react-router-dom';
import { Volume2, AlertTriangle, ArrowRight } from 'lucide-react';
import { Button } from '../ui';
import { playPhraseAudio } from '../../utils/audioUtils';

/**
 * ConceptCard — a NON-GRADED "read it, then Continue" teaching card used by
 * grammar concept sections and exam-topic intros.
 *
 * It never costs a heart and never touches SRS: there is no vocabId, and
 * tapping Continue calls `onAnswer(true)` so the lesson advances cleanly.
 *
 * Exercise shape (all fields optional except `type`):
 *   {
 *     type: "concept",
 *     title?: string,
 *     body?: string,
 *     examples?: [{ lb, en, note? }],
 *     status?: "needs_review",          // -> "⚠ Pending teacher review" badge
 *     cta?: { label: string, to: string } // -> navigates instead of advancing
 *   }
 *
 * Props: { exercise, onAnswer } — the shared exercise contract.
 */
export function ConceptCard({ exercise, onAnswer }) {
  const navigate = useNavigate();
  const examples = Array.isArray(exercise.examples) ? exercise.examples : [];
  const needsReview = exercise.status === 'needs_review';
  const cta = exercise.cta;

  return (
    <div className="flex flex-1 flex-col">
      {needsReview && (
        <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-pill bg-warning-soft px-3 py-1 text-caption font-bold text-warning-press">
          <AlertTriangle size={13} aria-hidden="true" /> Pending teacher review
        </span>
      )}

      {exercise.title && (
        <h2 className="mb-3 text-title font-extrabold text-content" lang="lb">
          {exercise.title}
        </h2>
      )}

      {exercise.body && (
        <p className="mb-5 whitespace-pre-line text-body leading-relaxed text-content-muted">
          {exercise.body}
        </p>
      )}

      {examples.length > 0 && (
        <ul className="space-y-2.5">
          {examples.map((ex, i) => (
            <li
              key={i}
              className="rounded-card border border-border bg-surface-sunken p-3.5"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p
                    className="text-callout font-bold text-content"
                    lang="lb"
                  >
                    {ex.lb}
                  </p>
                  {ex.en && (
                    <p className="mt-0.5 text-footnote text-content-subtle">
                      {ex.en}
                    </p>
                  )}
                  {ex.note && (
                    <p className="mt-1 text-caption italic text-content-faint">
                      {ex.note}
                    </p>
                  )}
                </div>
                {ex.lb && (
                  <button
                    type="button"
                    onClick={() => playPhraseAudio(ex.lb)}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-pill text-secondary transition-colors hover:bg-secondary-soft"
                    aria-label={`Listen to ${ex.lb}`}
                  >
                    <Volume2 size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Continue / CTA — pinned to the bottom of the exercise area. */}
      <div className="mt-auto pt-8">
        {cta ? (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            rightIcon={<ArrowRight size={20} aria-hidden="true" />}
            onClick={() => navigate(cta.to)}
          >
            {cta.label}
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => onAnswer(true)}
          >
            Continue
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * ExamHandoffCard — a thin wrapper over ConceptCard that renders an
 * {type:"exam_handoff", topicId, topicTitle} object as a card whose button
 * navigates to the live exam simulator ("/exam"). Non-graded; no vocabId.
 */
export function ExamHandoffCard({ exercise, onAnswer }) {
  return (
    <ConceptCard
      exercise={{
        type: 'concept',
        title: 'Practise this topic live',
        body: exercise.topicTitle
          ? `You've reviewed "${exercise.topicTitle}". Now try it in a real, timed exam conversation with the tutor.`
          : 'Now try this topic in a real, timed exam conversation with the tutor.',
        cta: { label: 'Open the exam simulator', to: '/exam' },
      }}
      onAnswer={onAnswer}
    />
  );
}

export default ConceptCard;

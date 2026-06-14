import {
  Award, CheckCircle2, AlertTriangle, XCircle, Info, ListChecks, RotateCcw, ArrowLeft,
} from "lucide-react";
import { Button, Card } from "../ui";

/**
 * ExamDebrief — renders the grader RUBRIC (the ONE source of truth for the
 * scored debrief) as a card. It is intentionally dumb: it only reads the
 * fixed-shape `result` object returned by `ai.examEnd` and never mutates it.
 *
 * RUBRIC shape:
 *   { criteria:[{key,label,band,comment}×5], verdict, actions[3], formative_note }
 *
 * Props:
 *   result    — the RUBRIC object (required).
 *   onRetry   — "Try again" handler (starts a fresh mock). Optional.
 *   onBack    — "Back" handler (leave the exam). Optional.
 */

/* BAND → chip styling. The four bands are a FIXED closed set shared with the
   grader. Mapping per the contract:
     below_a2      → danger   (red)
     approaching_a2→ warning  (gold)
     at_a2         → success  (green)
     above_a2      → primary  (brand green)
   We use the *-soft tinted backgrounds (token-driven, theme-flipping). */
const BAND_META = {
  below_a2:       { label: "Below A2",       cls: "bg-danger-soft text-danger" },
  approaching_a2: { label: "Approaching A2", cls: "bg-warning-soft text-warning" },
  at_a2:          { label: "At A2",          cls: "bg-success-soft text-success" },
  above_a2:       { label: "Above A2",       cls: "bg-success-soft text-primary" },
};
const BAND_FALLBACK = { label: "—", cls: "bg-surface-sunken text-content-muted" };

/* VERDICT → banner styling + icon. pass=success, borderline=warning, fail=danger. */
const VERDICT_META = {
  pass: {
    label: "Pass (practice estimate)",
    sub: "On this mock you reached the A2 oral bar.",
    cls: "bg-success-soft border-success/40 text-content",
    icon: CheckCircle2,
    iconCls: "text-success",
  },
  borderline: {
    label: "Borderline",
    sub: "Close — a few areas still sit below the A2 bar.",
    cls: "bg-warning-soft border-warning/50 text-content",
    icon: AlertTriangle,
    iconCls: "text-warning",
  },
  fail: {
    label: "Not yet at A2",
    sub: "More practice needed before the real test.",
    cls: "bg-danger-soft border-danger/40 text-content",
    icon: XCircle,
    iconCls: "text-danger",
  },
};

function BandChip({ band }) {
  const m = BAND_META[band] || BAND_FALLBACK;
  return (
    <span
      className={`inline-flex items-center shrink-0 h-7 px-2.5 rounded-pill text-caption font-extrabold uppercase tracking-wide ${m.cls}`}
    >
      {m.label}
    </span>
  );
}

export function ExamDebrief({ result, recap = null, onFixMistakes = null, onRetry, onBack }) {
  if (!result) return null;

  const criteria = Array.isArray(result.criteria) ? result.criteria : [];
  const actions = Array.isArray(result.actions) ? result.actions : [];
  const verdict = VERDICT_META[result.verdict] || VERDICT_META.borderline;
  const VerdictIcon = verdict.icon;
  const note =
    result.formative_note || "Practice estimate — not an official INLL result.";

  return (
    <div className="max-w-2xl mx-auto w-full px-4 py-4 space-y-4">
      {/* Heading */}
      <div className="flex items-center gap-2 px-0.5">
        <Award size={22} className="text-primary shrink-0" />
        <h2 className="text-title font-extrabold text-content">Exam debrief</h2>
      </div>

      {/* VERDICT banner */}
      <Card padding="md" className={`!border ${verdict.cls}`} role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <VerdictIcon size={28} className={`${verdict.iconCls} shrink-0`} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-subtitle font-extrabold leading-tight">{verdict.label}</p>
            <p className="text-footnote text-content-muted mt-0.5">{verdict.sub}</p>
          </div>
        </div>
      </Card>

      {/* Per-criterion rows */}
      <Card padding="none" className="overflow-hidden">
        <ul className="divide-y divide-border">
          {criteria.map((c) => (
            <li key={c.key} className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-footnote font-extrabold text-content">{c.label}</span>
                <BandChip band={c.band} />
              </div>
              {c.comment && (
                <p className="text-footnote text-content-muted mt-1.5 leading-snug">{c.comment}</p>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {/* 3 concrete actions to reach A2 */}
      {actions.length > 0 && (
        <Card padding="md">
          <div className="flex items-center gap-2 mb-2.5">
            <ListChecks size={18} className="text-secondary shrink-0" />
            <h3 className="text-callout font-extrabold text-content">To reach A2</h3>
          </div>
          <ol className="space-y-2">
            {actions.map((a, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-0.5 w-5 h-5 shrink-0 rounded-pill bg-success-soft text-primary text-caption font-extrabold flex items-center justify-center">
                  {i + 1}
                </span>
                <span className="text-footnote text-content leading-snug">{a}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {/* Post-exam weak-spot recap (feedback only AFTER the exam — never live).
          Shows this exam's recorded mistakes + the Fix-My-Mistakes hand-off. */}
      {recap && (recap.mistakes?.length > 0 || recap.fix_due_count > 0) && (
        <Card padding="md" className="space-y-2.5">
          <h3 className="text-callout font-extrabold text-content">From this exam</h3>
          {(recap.mistakes || []).map((mk, i) => (
            <div key={i} className="rounded-xl bg-surface-sunken px-3 py-2">
              <p className="text-caption font-bold uppercase tracking-wide text-content-subtle">
                {mk.label}
                {mk.recurring && (
                  <span className="ml-1.5 rounded-pill bg-danger-soft px-1.5 py-0.5 text-danger">
                    recurring
                  </span>
                )}
              </p>
              {(mk.wrong || mk.correct) && (
                <p className="mt-0.5 text-footnote">
                  {mk.wrong && <span className="text-danger line-through decoration-danger/50">{mk.wrong}</span>}
                  {mk.wrong && mk.correct && <span className="mx-1.5 text-content-faint">→</span>}
                  {mk.correct && <span className="font-semibold text-secondary">{mk.correct}</span>}
                </p>
              )}
              {mk.note && <p className="mt-0.5 text-caption text-content-muted">{mk.note}</p>}
            </div>
          ))}
          {onFixMistakes && recap.fix_due_count > 0 && (
            <Button fullWidth variant="secondary" onClick={onFixMistakes}>
              Fix my mistakes ({recap.fix_due_count} due)
            </Button>
          )}
        </Card>
      )}

      {/* Formative disclaimer — shown prominently */}
      <Card padding="sm" className="!bg-secondary-soft !border-secondary/40">
        <p className="text-footnote text-content flex items-start gap-2">
          <Info size={16} className="text-secondary shrink-0 mt-0.5" aria-hidden="true" />
          <span><b>Practice estimate, not official.</b> {note}</span>
        </p>
      </Card>

      {/* Actions */}
      <div className="flex gap-2 pt-1">
        {onRetry && (
          <Button fullWidth onClick={onRetry} leftIcon={<RotateCcw size={18} />}>
            Try again
          </Button>
        )}
        {onBack && (
          <Button variant="ghost" fullWidth={!onRetry} onClick={onBack} leftIcon={<ArrowLeft size={16} />}>
            Back
          </Button>
        )}
      </div>
    </div>
  );
}

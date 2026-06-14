import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Target, ArrowRight, X, Sparkles, WifiOff } from 'lucide-react';
import { ScreenHeader, Card, IconButton, Button, PageLoader } from '../components/ui';
import { ai } from '../utils/aiApi';
import { resolveTeachesRoute } from '../utils/weakSpots';

/**
 * WeakSpotsPage — the full "Weak Spots" screen (route "/weak-spots").
 *
 * Renders the backend's exam-impact-ranked weak spots (GET /api/weak-spots):
 * each skill the learner keeps getting wrong, ordered by how much it costs them
 * in the A2 oral exam, with recent example mistakes, a "Practise" link to the
 * best existing remediation (Phase 2 swaps these for generated drills), and a
 * dismiss action. Phase 1 = tracking + summary; remediation drills come next.
 */

const CATEGORY_META = {
  grammar: { label: 'Grammar', cls: 'bg-primary/15 text-primary' },
  discourse: { label: 'Speaking', cls: 'bg-accent/15 text-accent' },
  vocabulary: { label: 'Vocabulary', cls: 'bg-secondary/15 text-secondary' },
  picture: { label: 'Picture', cls: 'bg-warning-soft text-warning-press' },
};

function impactLabel(weight) {
  if (weight >= 4) return 'High impact';
  if (weight === 3) return 'Medium impact';
  return 'Lower impact';
}

function ExampleRow({ ex }) {
  const hasPair = ex.wrong || ex.correct;
  if (!hasPair && !ex.note) return null;
  return (
    <li className="text-footnote leading-relaxed">
      {hasPair ? (
        <span className="flex flex-wrap items-center gap-1.5">
          {ex.wrong && (
            <span className="text-danger line-through decoration-danger/50">{ex.wrong}</span>
          )}
          {ex.wrong && ex.correct && (
            <ArrowRight size={13} className="shrink-0 text-content-faint" aria-hidden="true" />
          )}
          {ex.correct && <span className="font-semibold text-secondary">{ex.correct}</span>}
        </span>
      ) : null}
      {ex.note && (
        <span className={`block text-content-muted ${hasPair ? 'mt-0.5' : ''}`}>{ex.note}</span>
      )}
    </li>
  );
}

export function WeakSpotsPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);     // { count, items } | null while loading
  const [offline, setOffline] = useState(false);
  const [fixDue, setFixDue] = useState(0);    // mistakes due for adaptive review

  useEffect(() => {
    let alive = true;
    ai.weakSpots(12)
      .then((d) => { if (alive) setData(d); })
      .catch(() => { if (alive) { setOffline(true); setData({ count: 0, items: [] }); } });
    ai.fixDue().then((d) => { if (alive) setFixDue(d.count); });
    return () => { alive = false; };
  }, []);

  const handleDismiss = useCallback((skillId) => {
    // Optimistic: drop it from the list immediately, then tell the server.
    setData((d) => (d ? { count: Math.max(0, d.count - 1), items: d.items.filter((i) => i.skill_id !== skillId) } : d));
    ai.dismissWeakSpot(skillId);
  }, []);

  if (data === null) return <PageLoader />;

  const items = data.items || [];

  return (
    <div>
      <ScreenHeader
        title="Weak spots"
        subtitle="Ranked by what matters most for your A2 oral exam"
        left={
          <IconButton label="Back" variant="ghost" onClick={() => navigate(-1)}>
            <ChevronLeft size={22} />
          </IconButton>
        }
      />

      <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        {items.length === 0 ? (
          <Card padding="lg" className="text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-secondary/15 text-secondary">
              {offline ? <WifiOff size={26} /> : <Sparkles size={26} />}
            </div>
            <h2 className="text-subtitle font-extrabold text-content">
              {offline ? 'Tutor engine offline' : 'No weak spots yet'}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-footnote text-content-muted">
              {offline
                ? 'Start the local server (./run.sh) to track your weak spots.'
                : 'Keep practising — when a mistake keeps coming back, it shows up here so you can fix it.'}
            </p>
            <div className="mt-5">
              <Button variant="secondary" size="md" onClick={() => navigate('/tutor')}>
                Practise with the tutor
              </Button>
            </div>
          </Card>
        ) : (
          <>
            {fixDue > 0 && (
              <Card padding="lg" className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-subtitle font-extrabold text-content">
                    {fixDue} due for review
                  </h2>
                  <p className="text-footnote text-content-muted">
                    A short active-recall session on what tripped you up.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => navigate('/fix-mistakes')}
                  rightIcon={<ArrowRight size={18} />}
                >
                  Fix now
                </Button>
              </Card>
            )}
            <p className="px-1 text-footnote text-content-muted">
              These are the skills your mistakes cluster around. Fixing the ones at the top
              moves your exam score the most.
            </p>
            {items.map((it) => {
              const cat = CATEGORY_META[it.category] || { label: it.category, cls: 'bg-surface-sunken text-content-muted' };
              return (
                <Card key={it.skill_id} padding="lg">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-danger/12 text-danger">
                      <Target size={20} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-subtitle font-extrabold text-content">{it.label}</h2>
                        <span className={`rounded-pill px-2 py-0.5 text-caption font-bold ${cat.cls}`}>
                          {cat.label}
                        </span>
                        {it.status === 'weak' && (
                          <span className="rounded-pill bg-danger-soft px-2 py-0.5 text-caption font-bold text-danger-press">
                            Recurring
                          </span>
                        )}
                        {it.improving && (
                          <span className="rounded-pill bg-primary/15 px-2 py-0.5 text-caption font-bold text-primary">
                            Improving · {it.correct_streak}/3
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-footnote leading-relaxed text-content-muted">
                        {it.summary}
                      </p>
                      <p className="mt-1.5 text-caption font-bold uppercase tracking-wide text-content-subtle">
                        {impactLabel(it.exam_weight)} · {it.mistake_count}{' '}
                        {it.mistake_count === 1 ? 'slip' : 'slips'}
                      </p>
                    </div>
                  </div>

                  {Array.isArray(it.examples) && it.examples.length > 0 && (
                    <ul className="mt-3 space-y-1.5 rounded-xl bg-surface-sunken px-3 py-2.5">
                      {it.examples.map((ex, i) => (
                        <ExampleRow key={i} ex={ex} />
                      ))}
                    </ul>
                  )}

                  <div className="mt-4 flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => navigate(resolveTeachesRoute(it.teaches))}
                      rightIcon={<ArrowRight size={18} />}
                    >
                      Practise
                    </Button>
                    <Button
                      variant="ghost"
                      size="md"
                      leftIcon={<X size={16} />}
                      onClick={() => handleDismiss(it.skill_id)}
                    >
                      Dismiss
                    </Button>
                  </div>
                </Card>
              );
            })}
          </>
        )}
      </main>
    </div>
  );
}

export default WeakSpotsPage;

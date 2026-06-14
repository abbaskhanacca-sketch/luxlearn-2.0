import { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Lightbulb, BookOpen, ArrowRight } from 'lucide-react';
import { ScreenHeader, Card, IconButton } from '../components/ui';
import curriculum from '../data/curriculum.json';
import grammarData from '../data/grammar.json';

/**
 * GrammarPage — the target of "/tips/:skillId" (HomePage's "Grammar tips"
 * button). Shows the named skill's `tips` text from curriculum.json, then links
 * to the two grammar modules (n-rule + adjective-agreement) by routing to their
 * grammar lessons (`kind:"grammar"`) wherever they live in the curriculum.
 *
 * Consumes curriculum.json + grammar.json read-only; styled with design tokens.
 */

// The two grammar modules, in display order. Titles are resolved from
// grammar.json at render time so this page never hard-codes copy.
const GRAMMAR_MODULE_IDS = ['n-rule', 'adjective-agreement'];

// Find the [skillId, lessonIndex] of the grammar lesson teaching `grammarId`,
// scanning every skill's lessons for a `kind:"grammar"` entry. Returns null if
// the curriculum doesn't (yet) contain that module.
function findGrammarLessonRoute(grammarId) {
  for (const skill of curriculum.skills) {
    const idx = (skill.lessons || []).findIndex(
      (l) => l.kind === 'grammar' && l.grammarId === grammarId
    );
    if (idx !== -1) return { skillId: skill.id, lessonIndex: idx };
  }
  return null;
}

export function GrammarPage() {
  const { skillId } = useParams();
  const navigate = useNavigate();

  const skill = useMemo(
    () => curriculum.skills.find((s) => s.id === skillId),
    [skillId]
  );

  // Resolve each grammar module to its title + lesson route once.
  const modules = useMemo(
    () =>
      GRAMMAR_MODULE_IDS.map((id) => {
        const mod = grammarData?.[id];
        const route = findGrammarLessonRoute(id);
        return {
          id,
          title: mod?.title || id,
          title_lb: mod?.title_lb,
          intro: mod?.intro,
          needsReview: mod?.status === 'needs_review',
          route,
        };
      }),
    []
  );

  return (
    <div>
      <ScreenHeader
        title="Grammar tips"
        subtitle={skill?.name}
        left={
          <IconButton label="Back" variant="ghost" onClick={() => navigate(-1)}>
            <ChevronLeft size={22} />
          </IconButton>
        }
      />

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        {/* The skill's own tips text */}
        {skill?.tips ? (
          <Card padding="lg" className="bg-accent/10">
            <p className="mb-2 flex items-center gap-1.5 text-overline font-extrabold uppercase tracking-wide text-accent">
              <Lightbulb size={15} aria-hidden="true" /> Tip
            </p>
            <p className="whitespace-pre-line text-body leading-relaxed text-content">
              {skill.tips}
            </p>
          </Card>
        ) : (
          <Card padding="lg">
            <p className="text-body text-content-muted">
              No tips for this skill yet — explore the grammar modules below.
            </p>
          </Card>
        )}

        {/* Links to the two grammar modules */}
        <section>
          <h2 className="mb-2.5 px-1 text-overline font-extrabold uppercase tracking-wide text-content-subtle">
            Grammar modules
          </h2>
          <div className="space-y-3">
            {modules.map((m) => {
              const disabled = !m.route;
              return (
                <Card
                  key={m.id}
                  as="button"
                  interactive={!disabled}
                  padding="md"
                  disabled={disabled}
                  onClick={() =>
                    m.route &&
                    navigate(
                      `/lesson/${m.route.skillId}/${m.route.lessonIndex}`
                    )
                  }
                  className={`flex w-full items-center gap-3 text-left ${
                    disabled ? 'opacity-50' : ''
                  }`}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-pill bg-accent/15 text-accent">
                    <BookOpen size={20} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-extrabold text-content">
                        {m.title}
                      </span>
                      {m.needsReview && (
                        <span className="shrink-0 rounded-pill bg-warning-soft px-2 py-0.5 text-caption font-bold text-warning-press">
                          Review
                        </span>
                      )}
                    </span>
                    {(m.intro || m.title_lb) && (
                      <span className="mt-0.5 line-clamp-2 block text-footnote text-content-muted">
                        {m.intro || m.title_lb}
                      </span>
                    )}
                    {disabled && (
                      <span className="mt-0.5 block text-caption text-content-faint">
                        Coming soon
                      </span>
                    )}
                  </span>
                  {!disabled && (
                    <ArrowRight
                      size={18}
                      className="shrink-0 text-content-faint"
                      aria-hidden="true"
                    />
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

export default GrammarPage;

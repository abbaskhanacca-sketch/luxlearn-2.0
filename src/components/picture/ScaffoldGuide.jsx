import { useState } from "react";
import {
  ChevronDown, ListChecks, BookOpen, Check, Circle, Sparkles,
} from "lucide-react";
import { Card } from "../ui";

/**
 * ScaffoldGuide — a token-styled, collapsible cheat-sheet for the
 * picture-description module. Three sections:
 *
 *   1. The 7-step speaking order (from docs/knowledge/picture-description.md §1).
 *   2. The function -> Luxembourgish phrase table (real LB + English gloss).
 *   3. A live COVERAGE CHECKLIST: one row per expected_point (label_en) that
 *      ticks ✓ when the latest feedback `coverage[key]` is true.
 *
 * Props:
 *   expectedPoints : Array<{ key: string, label_en: string }>
 *                    — the scene's fixed expected_points (the closed 7-key set).
 *   coverage       : { [key]: boolean }  — latest feedback coverage map. Absent /
 *                    unknown keys read as not-yet-covered. Optional.
 *
 * Encouraging by design: the checklist shows how many of the points the learner
 * has already touched and nudges toward the rest. The collapse toggle is a full
 * 44px touch target; everything respects the OS reduced-motion setting because
 * the only animation (the chevron rotate) is a plain CSS transition that the
 * global `prefers-reduced-motion` rule in index.css already neutralises.
 */

/* The canonical 7-step speaking order (picture-description.md §1). */
const STEPS = [
  { lb: "Op der Foto gesinn ech… / Hei ass eng Foto vun…", en: "Open / overview — say what kind of scene it is." },
  { lb: "Si sinn an der Stad / op enger Terrass…", en: "Where the people are." },
  { lb: "Et ass Summer / et ass waarm / den Himmel ass blo…", en: "When / weather / time of day." },
  { lb: "Si schwätzen, si trëppelen, si iessen…", en: "What the people are doing." },
  { lb: "Positioun → Alter → Roll → Kleeder…", en: "Describe individual people (position, age, role, clothing)." },
  { lb: "an der Mëtt, lénks, riets, am Hannergrond, virun, hannert…", en: "Position objects — use prepositions of place." },
  { lb: "Ech mengen…, Vläicht…, Ech fannen…", en: "Speculate + give your opinion." },
];

/* Function -> Luxembourgish phrase table (picture-description.md §1). */
const PHRASES = [
  { fn: "I see…", lb: "Ech gesinn… / Op der Foto gesinn ech…", en: "I see… / In the photo I see…" },
  { fn: "There is / are…", lb: "Et gëtt… / Et ginn…", en: "There is… / there are…" },
  { fn: "Here is a photo of…", lb: "Hei ass eng Foto vun…", en: "Here is a photo of…" },
  { fn: "The people are…", lb: "D'Leit sinn… / D'Persoune sinn…", en: "The people are… (location)" },
  { fn: "I think that…", lb: "Ech mengen, datt…", en: "I think that…" },
  { fn: "Maybe / perhaps…", lb: "Vläicht… / Ech ginn net sécher, vläicht…", en: "Maybe… / I'm not sure, maybe…" },
  { fn: "My opinion…", lb: "Ech fannen d'Bild ganz schéin.", en: "I find the picture very nice." },
];

export function ScaffoldGuide({ expectedPoints = [], coverage = null }) {
  const [open, setOpen] = useState(true);

  const points = Array.isArray(expectedPoints) ? expectedPoints : [];
  const cov = coverage && typeof coverage === "object" ? coverage : {};
  const covered = points.reduce((n, p) => n + (cov[p.key] ? 1 : 0), 0);
  const total = points.length;
  const allDone = total > 0 && covered === total;

  return (
    <Card padding="none" className="overflow-hidden">
      {/* Collapse toggle — full-width, 44px+ touch target. */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full min-h-[44px] flex items-center gap-2 px-4 py-3 text-left"
      >
        <span className="w-8 h-8 rounded-pill bg-secondary-soft text-secondary flex items-center justify-center shrink-0">
          <ListChecks size={16} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-footnote font-extrabold text-content leading-tight">
            Describing the picture
          </span>
          <span className="block text-overline text-content-subtle leading-tight">
            Scaffold, phrases &amp; your coverage
          </span>
        </span>
        {total > 0 && (
          <span
            className={`text-overline font-bold px-2 h-6 rounded-pill flex items-center gap-1 shrink-0 ${
              allDone ? "bg-success-soft text-primary" : "bg-surface-sunken text-content-muted"
            }`}
          >
            {allDone && <Sparkles size={12} />}
            {covered}/{total}
          </span>
        )}
        <ChevronDown
          size={18}
          className={`text-content-faint shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-border pt-3">
          {/* 1. COVERAGE CHECKLIST */}
          <section aria-label="Coverage checklist">
            <div className="flex items-center gap-1.5 mb-2">
              <Check size={14} className="text-primary" />
              <h4 className="text-overline font-extrabold uppercase tracking-wide text-content-subtle">
                Your coverage
              </h4>
            </div>
            {total === 0 ? (
              <p className="text-footnote text-content-faint">
                Start speaking — your points will tick here as you cover them.
              </p>
            ) : (
              <>
                <ul className="space-y-1.5">
                  {points.map((p) => {
                    const done = !!cov[p.key];
                    return (
                      <li key={p.key} className="flex items-start gap-2">
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-pill flex items-center justify-center shrink-0 ${
                            done ? "bg-success-soft text-primary" : "bg-surface-sunken text-content-faint"
                          }`}
                          aria-hidden="true"
                        >
                          {done ? <Check size={13} /> : <Circle size={9} />}
                        </span>
                        <span
                          className={`text-footnote leading-snug ${
                            done ? "text-content-muted line-through decoration-primary/40" : "text-content"
                          }`}
                        >
                          {p.label_en}
                          <span className="sr-only">{done ? " — covered" : " — not yet covered"}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p
                  className="text-overline mt-2 font-semibold text-content-subtle"
                  role="status"
                  aria-live="polite"
                >
                  {allDone
                    ? "Super! You've touched every point — now add detail and colour. 🎉"
                    : `${covered} of ${total} covered — keep going, you've got this.`}
                </p>
              </>
            )}
          </section>

          {/* 2. 7-STEP SPEAKING ORDER */}
          <section aria-label="Speaking order">
            <div className="flex items-center gap-1.5 mb-2">
              <ListChecks size={14} className="text-secondary" />
              <h4 className="text-overline font-extrabold uppercase tracking-wide text-content-subtle">
                Speaking order
              </h4>
            </div>
            <ol className="space-y-1.5">
              {STEPS.map((s, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-0.5 w-5 h-5 rounded-pill bg-secondary-soft text-secondary text-caption font-extrabold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-footnote font-semibold text-content leading-snug" lang="lb">
                      {s.lb}
                    </span>
                    <span className="block text-overline text-content-subtle leading-snug">{s.en}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* 3. FUNCTION -> LB PHRASE TABLE */}
          <section aria-label="Phrase bank">
            <div className="flex items-center gap-1.5 mb-2">
              <BookOpen size={14} className="text-primary" />
              <h4 className="text-overline font-extrabold uppercase tracking-wide text-content-subtle">
                Useful phrases
              </h4>
            </div>
            <ul className="space-y-1.5">
              {PHRASES.map((p) => (
                <li
                  key={p.fn}
                  className="rounded-sm bg-surface-sunken px-3 py-2"
                >
                  <span className="block text-footnote font-bold text-content leading-snug" lang="lb">
                    {p.lb}
                  </span>
                  <span className="block text-overline text-content-subtle leading-snug">
                    {p.fn} — {p.en}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </Card>
  );
}

export default ScaffoldGuide;

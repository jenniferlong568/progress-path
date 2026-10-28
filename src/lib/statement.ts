/**
 * Progress statements: built only from recorded data with fixed templates (no AI).
 * Each objective's data, status and trend is summarised, then an overall line for the goal.
 */
import type { Objective, Student } from "./types";
import { isPercent } from "./types";
import { inRange, trendOf, type GoalView, type Range } from "./stats";
import { suggestRating, type Rating } from "./rating";
import en, { type ObjectiveFacts, type Strings } from "@/i18n/en";

export type Version = "family" | "teacher";

export interface StatementOptions {
  version: Version;
  periodName: string;
  strings?: Strings;
  /** Overrides the suggested rating in the overall line. */
  rating?: Rating;
}

const round = (v: number) => Math.round(v * 10) / 10;

/** A number with its unit, in the given language. */
export function valueText(o: Objective, v: number, s: Strings = en): string {
  if (isPercent(o.method)) return `${Math.round(v)}%`;
  if (o.method === "rubric") return s.rubricValue(String(round(v)));
  return `${round(v)} ${s.unitOf(o)}`.trim();
}

/** Lowest to highest result, with the unit once: "15–17 words correct per minute". */
function rangeText(o: Objective, low: number, high: number, s: Strings): string {
  if (isPercent(o.method)) return `${Math.round(low)}%–${Math.round(high)}%`;
  if (o.method === "rubric") return s.rubricValue(`${round(low)}–${round(high)}`);
  return `${round(low)}–${round(high)} ${s.unitOf(o)}`.trim();
}

/** The objective's name for the statement. */
function nameOf(o: Objective, s: Strings, version: Version): string {
  return s.objectiveName(o, version).replace(/\.\s*$/, "");
}

export function objectiveFacts(o: Objective, n: number, student: Student, view: GoalView, r: Range, opts: StatementOptions): ObjectiveFacts | null {
  const s = opts.strings ?? en;
  const ov = view.objectives.find((x) => x.o.id === o.id)!;
  const inP = inRange(ov.entries, r);
  const base = { n, name: nameOf(o, s, opts.version), initials: student.initials, periodName: opts.periodName };
  if (!inP.length) return null;
  const vals = inP.map((e) => e.value);
  const latest = vals[vals.length - 1];
  const dir = o.target >= o.baseline ? 1 : -1;
  const diff = (latest - o.baseline) * dir;
  const c = ov.check;
  return {
    ...base,
    count: inP.length,
    latest: valueText(o, latest, s),
    baseline: valueText(o, o.baseline, s),
    target: valueText(o, o.target, s),
    range: rangeText(o, Math.min(...vals), Math.max(...vals), s),
    average: valueText(o, vals.reduce((a, b) => a + b, 0) / vals.length, s),
    firstDate: s.date(inP[0].date),
    lastDate: s.date(inP[inP.length - 1].date),
    change: diff > 0 ? "better" : diff < 0 ? "worse" : "same",
    trend: trendOf(o, inP),
    status: c.status,
    share: c.ratio != null && isFinite(c.ratio) && c.status !== "met" && c.status !== "needs_data" ? `${Math.round(c.ratio * 100)}%` : null,
  };
}

/** The full statement for one goal: a paragraph per objective, then an overall line. */
export function goalStatement(student: Student, view: GoalView, r: Range, opts: StatementOptions): string {
  const s = opts.strings ?? en;
  const t = s[opts.version];
  if (!view.objectives.length) return s.noObjectives;
  const lines = view.objectives.map(({ o }, i) => {
    const f = objectiveFacts(o, i + 1, student, view, r, opts);
    return f ? t.objective(f) : t.noData({ n: i + 1, name: nameOf(o, s, opts.version), initials: student.initials, periodName: opts.periodName } as ObjectiveFacts);
  });
  const overall = t.overall({
    initials: student.initials,
    rating: opts.rating ?? suggestRating(view, r),
    status: view.status,
    total: view.objectives.length,
    met: view.objectives.filter((x) => x.status === "met").length,
    onTrack: view.objectives.filter((x) => x.status === "on_track").length,
  });
  return [...lines, overall].join("\n\n");
}


import { parseISO } from "date-fns";
import type { Entry, Goal, Objective } from "./types";
import { RUBRIC_LABELS, isPercent } from "./types";
import { todayISO } from "./dates";
import { STATUS_CONFIG } from "./status-config";
import en, { type Strings } from "@/i18n/en";

export type Status = "on_track" | "slightly_below" | "critically_below" | "needs_data" | "met";

export const STATUS_LABELS: Record<Status, string> = {
  on_track: "On track",
  slightly_below: "Slightly below",
  critically_below: "Critically below",
  needs_data: "Needs more data",
  met: "Goal met",
};

const pct = (x: number) => `${Math.round(x * 100)}%`;
const C = STATUS_CONFIG;

/** The rules in plain words, built from the settings in status-config.ts. */
export const STATUS_RULES = [
  "Only evidence dated in the selected reporting period counts.",
  `Fewer than ${C.minDataPoints} results → Needs more data.`,
  ...(C.showGoalMet ? ["Most recent result at or past the target → Goal met."] : []),
  "Otherwise the average of the results is compared with the expected value today. Expected is a straight line from the baseline (on the baseline date) to the target (on the target date).",
  `Average is ${pct(C.onTrackAt)} or more of expected → On track; ${pct(C.slightlyBelowAt)}–${Math.round(C.onTrackAt * 100) - 1}% → Slightly below; under ${pct(C.slightlyBelowAt)} → Critically below.`,
  "When a lower number is better (like fewer prompts), the comparison is flipped.",
  "A goal takes the status of its lowest objective.",
];

export interface Range {
  start: string;
  end: string;
}

export function sortByDate(entries: Entry[]): Entry[] {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function inRange(entries: Entry[], r: Range): Entry[] {
  return sortByDate(entries.filter((e) => e.date >= r.start && e.date <= r.end));
}

/** Everything behind one objective's status, so it can be explained with numbers. */
export interface Check {
  status: Status;
  /** Results in the reporting period */
  count: number;
  average: number | null;
  latest: number | null;
  /** Expected value on `asOf` */
  expected: number | null;
  /** average ÷ expected (or expected ÷ average when lower is better) */
  ratio: number | null;
  asOf: string;
  lowerIsBetter: boolean;
}

export function checkObjective(o: Objective, entries: Entry[], period: Range, today = todayISO()): Check {
  const inP = inRange(entries, period);
  const asOf = today < period.start ? period.start : today > period.end ? period.end : today;
  const lowerIsBetter = o.target < o.baseline;
  const base = { count: inP.length, asOf, lowerIsBetter, average: null, latest: null, expected: null, ratio: null };
  if (inP.length < C.minDataPoints) return { ...base, status: "needs_data", latest: inP.at(-1)?.value ?? null };
  const latest = inP[inP.length - 1].value;
  const average = inP.reduce((sum, e) => sum + e.value, 0) / inP.length;
  const t0 = parseISO(o.baselineDate).getTime();
  const t1 = parseISO(o.targetDate).getTime();
  const frac = t1 > t0 ? Math.min(1, Math.max(0, (parseISO(asOf).getTime() - t0) / (t1 - t0))) : 1;
  const expected = o.baseline + (o.target - o.baseline) * frac;
  const ratio = lowerIsBetter
    ? (average === 0 ? Infinity : expected / average)
    : (expected === 0 ? 1 : average / expected);
  const reached = lowerIsBetter ? latest <= o.target : latest >= o.target;
  const status: Status = C.showGoalMet && reached ? "met"
    : ratio >= C.onTrackAt ? "on_track"
    : ratio >= C.slightlyBelowAt ? "slightly_below"
    : "critically_below";
  return { ...base, status, latest, average, expected, ratio };
}

export function objectiveStatus(o: Objective, entries: Entry[], period: Range, today = todayISO()): Status {
  return checkObjective(o, entries, period, today).status;
}

/** Plain-words explanation of an objective's status, with its numbers. */
export function explainObjective(o: Objective, c: Check, s: Strings = en): string[] {
  const label = s.statuses[c.status];
  const x = s.explain;
  if (c.status === "needs_data") return [x.needsData(c.count, C.minDataPoints, label)];
  if (c.status === "met") return [x.met(valueIn(o, c.latest!, s), valueIn(o, o.target, s), label)];
  return [
    x.headline(fmtNum(o, c.average, s), fmtNum(o, c.expected, s), label),
    x.share(c.ratio === Infinity ? null : pct(c.ratio!), c.count, s.date(c.asOf)),
    x.line(fmtNum(o, o.baseline, s), s.date(o.baselineDate), fmtNum(o, o.target, s), s.date(o.targetDate)),
    ...(c.lowerIsBetter ? [x.lowerIsBetter] : []),
    x.thresholds(pct(C.onTrackAt), pct(C.slightlyBelowAt), Math.round(C.onTrackAt * 100) - 1),
  ];
}

const round1 = (v: number) => Math.round(v * 10) / 10;
/** A number with its unit, in the given language. */
export function valueIn(o: Objective, v: number, s: Strings = en): string {
  if (isPercent(o.method)) return `${Math.round(v)}%`;
  if (o.method === "rubric") return s.rubricValue(s.num(round1(v)));
  return `${s.num(round1(v))} ${s.unitOf(o)}`.trim();
}

/** A goal takes the status of its lowest objective (order set in status-config.ts). */
export function combineStatus(list: Status[]): Status {
  if (!list.length) return "needs_data";
  const rank = (s: Status) => C.rollupOrder.indexOf(s);
  return list.reduce((low, s) => (rank(s) < rank(low) ? s : low));
}

export interface ObjectiveView {
  o: Objective;
  entries: Entry[];
  status: Status;
  check: Check;
}

export interface GoalView {
  goal: Goal;
  objectives: ObjectiveView[];
  status: Status;
}

export function goalView(goal: Goal, objectives: Objective[], entries: Entry[], period: Range, today = todayISO()): GoalView {
  const objs: ObjectiveView[] = objectives
    .filter((o) => o.goalId === goal.id)
    .map((o) => {
      const oe = entries.filter((e) => e.objectiveId === o.id);
      const check = checkObjective(o, oe, period, today);
      return { o, entries: oe, status: check.status, check };
    });
  return { goal, objectives: objs, status: combineStatus(objs.map((x) => x.status)) };
}

/** Plain-words explanation of a goal's status. */
export function explainGoal(v: GoalView, s: Strings = en, version: "family" | "teacher" = "teacher"): string[] {
  if (!v.objectives.length) return [s.explain.noObjectives];
  const i = v.objectives.findIndex((x) => x.status === v.status);
  const lowest = v.objectives[i];
  return [
    s.explain.goalRule,
    s.explain.lowest(i + 1, s.objectiveName(lowest.o, version).replace(/\.\s*$/, ""), s.statuses[v.status]),
    ...explainObjective(lowest.o, lowest.check, s),
  ];
}

export function fmtNum(o: Objective, v: number | null | undefined, s: Strings = en): string {
  if (v == null) return "—";
  if (isPercent(o.method)) return `${Math.round(v)}%`;
  return s.num(Math.round(v * 10) / 10);
}

export function withUnit(o: Objective, v: number | null | undefined): string {
  if (v == null) return "—";
  const u = o.unit.trim();
  if (isPercent(o.method)) {
    const r = Math.round(v);
    return u.startsWith("%") ? `${r}${u}` : `${r}% ${u}`.trim();
  }
  if (o.method === "rubric") return `${Math.round(v * 10) / 10} on the 1–4 rubric`;
  return `${Math.round(v * 10) / 10} ${u}`.trim();
}

export function formatEntryValue(o: Objective, e: Entry): string {
  switch (o.method) {
    case "trials":
      return e.total ? `${e.correct} of ${e.total} correct (${Math.round(e.value)}%)` : `${Math.round(e.value)}%`;
    case "accuracy":
      return `${Math.round(e.value)}%`;
    case "rubric":
      return `${e.value} – ${RUBRIC_LABELS[e.value] ?? ""}`;
    default:
      return withUnit(o, e.value);
  }
}

export function isLink(s: string) {
  return /^https?:\/\/\S+$/i.test(s.trim());
}

export type Trend = "improving" | "steady" | "declining" | "unknown";

/**
 * Direction of recent results: the slope of a straight line through them, compared with
 * the planned change from baseline to target. Needs at least 3 results.
 */
export function trendOf(o: Objective, inPeriod: Entry[]): Trend {
  if (inPeriod.length < 3) return "unknown";
  const xs = inPeriod.map((e) => parseISO(e.date).getTime() / 86400000);
  const ys = inPeriod.map((e) => e.value);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  if (den === 0) return "steady";
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den; // per day
  const span = Math.abs(o.target - o.baseline) || Math.abs(my) || 1;
  const better = (o.target >= o.baseline ? 1 : -1) * slope * 30; // change per month, positive = better
  if (better > 0.03 * span) return "improving";
  if (better < -0.03 * span) return "declining";
  return "steady";
}

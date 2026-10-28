import { parseISO } from "date-fns";
import type { Entry, Goal, Objective, Student } from "./types";
import { RUBRIC_LABELS, isPercent } from "./types";
import { fmtDate, todayISO } from "./dates";
import { STATUS_CONFIG } from "./status-config";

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
export function explainObjective(o: Objective, c: Check): string[] {
  const label = STATUS_LABELS[c.status];
  if (c.status === "needs_data")
    return [`${c.count} ${c.count === 1 ? "result" : "results"} in this reporting period. At least ${C.minDataPoints} are needed → ${label}.`];
  if (c.status === "met")
    return [`Most recent result ${withUnit(o, c.latest)} has reached the target of ${withUnit(o, o.target)} → ${label}.`];
  const share = c.ratio === Infinity ? "far better than" : `${pct(c.ratio!)} of`;
  return [
    `Average ${fmtNum(o, c.average)} vs. expected ${fmtNum(o, c.expected)} at this point → ${label}.`,
    `That is ${share} expected progress (${c.count} results this period; expected is for ${fmtDate(c.asOf)}).`,
    `Expected follows a straight line from the baseline ${fmtNum(o, o.baseline)} on ${fmtDate(o.baselineDate)} to the target ${fmtNum(o, o.target)} on ${fmtDate(o.targetDate)}.`,
    ...(c.lowerIsBetter ? ["Lower is better here, so the comparison is expected ÷ average."] : []),
    `On track is ${pct(C.onTrackAt)} or more; Slightly below is ${pct(C.slightlyBelowAt)}–${Math.round(C.onTrackAt * 100) - 1}%; under ${pct(C.slightlyBelowAt)} is Critically below.`,
  ];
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
export function explainGoal(v: GoalView): string[] {
  if (!v.objectives.length) return ["This goal has no objectives yet → Needs more data."];
  const i = v.objectives.findIndex((x) => x.status === v.status);
  const lowest = v.objectives[i];
  return [
    "A goal takes the status of its lowest objective.",
    `Lowest: Objective ${i + 1} (${lowest.o.description.replace(/\.$/, "")}) → ${STATUS_LABELS[v.status]}.`,
    ...explainObjective(lowest.o, lowest.check),
  ];
}

export function fmtNum(o: Objective, v: number | null | undefined): string {
  if (v == null) return "—";
  if (isPercent(o.method)) return `${Math.round(v)}%`;
  return `${Math.round(v * 10) / 10}`;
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

function objectiveLine(o: Objective, entries: Entry[], r: Range, status: Status, initials: string, ff: boolean): string {
  const inP = inRange(entries, r);
  const name = (ff && o.familyLanguage ? o.familyLanguage : o.description).replace(/\.\s*$/, "");
  const label = STATUS_LABELS[status];
  const vals = inP.map((e) => e.value);
  if (!vals.length)
    return `${name}: No results were recorded this period (baseline ${fmtNum(o, o.baseline)}, target ${fmtNum(o, o.target)}). Status: ${label}.`;
  const low = Math.min(...vals), high = Math.max(...vals), last = vals[vals.length - 1];
  if (ff)
    return `${name}: We checked this ${vals.length} times. Scores went from ${fmtNum(o, low)} to ${withUnit(o, high)}. The latest score was ${withUnit(o, last)}. ${initials} started at ${fmtNum(o, o.baseline)} and is working toward ${fmtNum(o, o.target)}. Status: ${label}.`;
  return `${name}: Assessed ${vals.length} times this period. Results ranged from ${fmtNum(o, low)} to ${withUnit(o, high)}. Most recent result: ${withUnit(o, last)} (baseline ${fmtNum(o, o.baseline)}, target ${fmtNum(o, o.target)}). Status: ${label}.`;
}

/** Template-only progress statement for one goal, built from recorded data. */
export function goalStatement(
  student: Student,
  objs: ObjectiveView[],
  r: Range,
  familyFriendly = false,
  today = todayISO(),
): string {
  if (!objs.length) return `No objectives have been added to this goal yet.`;
  const withStatus = objs.map((x) => ({ ...x, status: objectiveStatus(x.o, x.entries, r, today) }));
  const lines = withStatus.map((x) => objectiveLine(x.o, x.entries, r, x.status, student.initials, familyFriendly));
  const met = withStatus.filter((x) => x.status === "met").length;
  const on = withStatus.filter((x) => x.status === "on_track").length;
  const slightly = withStatus.filter((x) => x.status === "slightly_below").length;
  const critical = withStatus.filter((x) => x.status === "critically_below").length;
  const below = slightly + critical;
  const more = withStatus.filter((x) => x.status === "needs_data").length;
  const total = withStatus.length;
  let overall = familyFriendly
    ? `Overall: ${student.initials} has reached ${met} of ${total} steps for this goal and is on track with ${on}.`
    : `${student.initials} has met ${met} of ${total} objectives and is on track in ${on} for this goal.`;
  const extra: string[] = [];
  if (slightly) extra.push(`${slightly} ${slightly === 1 ? "is" : "are"} slightly below expected progress`);
  if (critical) extra.push(`${critical} ${critical === 1 ? "is" : "are"} critically below expected progress`);
  if (more) extra.push(`${more} ${more === 1 ? "needs" : "need"} more data`);
  if (extra.length) overall += familyFriendly ? ` We are still working on ${below + more}.` : ` Of the others, ${extra.join(", ")}.`;
  return [...lines, overall].join("\n\n");
}

import { parseISO } from "date-fns";
import type { Entry, Goal, Objective, Student } from "./types";
import { RATING_LABELS } from "./types";
import { fmtDate, todayISO } from "./dates";

export type Status = "on_track" | "needs_data" | "below" | "met" | "notes";

export const STATUS_LABELS: Record<Status, string> = {
  on_track: "On track",
  needs_data: "Needs more data",
  below: "Below expected",
  met: "Goal met",
  notes: "Notes only",
};

export const STATUS_RULES = [
  "Only results from the selected reporting period are counted.",
  "Fewer than 3 results → Needs more data.",
  "Most recent result at or past the target → Goal met.",
  "Average of the last 3 results at or above where a straight line from baseline to target says the student should be today → On track.",
  "Otherwise → Below expected.",
  "A goal is Goal met when every objective is met; Needs more data if any objective needs data; Below expected if any objective is below; otherwise On track.",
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

export function objectiveStatus(o: Objective, entries: Entry[], period: Range, today = todayISO()): Status {
  const inP = inRange(entries, period);
  if (o.method === "observation") return inP.length < 3 ? "needs_data" : "notes";
  const vals = inP.filter((e) => e.value != null);
  if (vals.length < 3) return "needs_data";
  if (o.baseline == null || o.target == null || o.target === o.baseline) return "on_track";
  const dir = o.target > o.baseline ? 1 : -1;
  const last = vals[vals.length - 1].value as number;
  if ((last - o.target) * dir >= 0) return "met";
  const last3 = vals.slice(-3);
  const avg = last3.reduce((s, e) => s + (e.value as number), 0) / 3;
  const ref = today < period.end ? today : period.end;
  const t0 = parseISO(o.baselineDate).getTime();
  const t1 = parseISO(o.targetDate).getTime();
  const tr = parseISO(ref).getTime();
  const frac = t1 > t0 ? Math.min(1, Math.max(0, (tr - t0) / (t1 - t0))) : 1;
  const expected = o.baseline + (o.target - o.baseline) * frac;
  return (avg - expected) * dir >= 0 ? "on_track" : "below";
}

export function combineStatus(list: Status[]): Status {
  if (!list.length) return "needs_data";
  const s = list.filter((x) => x !== "notes");
  if (!s.length) return "notes";
  if (s.every((x) => x === "met")) return "met";
  if (s.includes("needs_data")) return "needs_data";
  if (s.includes("below")) return "below";
  return "on_track";
}

export interface ObjectiveView {
  o: Objective;
  entries: Entry[];
  status: Status;
}

export function goalView(goal: Goal, objectives: Objective[], entries: Entry[], period: Range, today = todayISO()) {
  const objs: ObjectiveView[] = objectives
    .filter((o) => o.goalId === goal.id)
    .map((o) => {
      const oe = entries.filter((e) => e.objectiveId === o.id);
      return { o, entries: oe, status: objectiveStatus(o, oe, period, today) };
    });
  return { goal, objectives: objs, status: combineStatus(objs.map((x) => x.status)) };
}

export function fmtNum(o: Objective, v: number | null | undefined): string {
  if (v == null) return "—";
  if (o.method === "percentage") return `${Math.round(v)}%`;
  return `${Math.round(v * 10) / 10}`;
}

export function withUnit(o: Objective, v: number | null | undefined): string {
  if (v == null) return "—";
  const u = o.unit.trim();
  if (o.method === "percentage") {
    const r = Math.round(v);
    return u.startsWith("%") ? `${r}${u}` : `${r}% ${u}`.trim();
  }
  if (o.method === "rating") return `${Math.round(v * 10) / 10} on the 1–4 scale`;
  return `${Math.round(v * 10) / 10} ${u}`.trim();
}

export function formatEntryValue(o: Objective, e: Entry): string {
  if (o.method === "observation") return e.text || "";
  if (e.value == null) return "—";
  switch (o.method) {
    case "percentage":
      return e.correct != null && e.total ? `${Math.round(e.value)}% (${e.correct}/${e.total})` : `${Math.round(e.value)}%`;
    case "frequency":
      return e.minutes ? `${e.value} times in ${e.minutes} min` : `${e.value} times`;
    case "duration":
      return e.outOf ? `${e.value} of ${e.outOf} min` : `${e.value} min`;
    case "rating":
      return `${e.value} – ${RATING_LABELS[e.value] ?? ""}`;
    default:
      return String(e.value);
  }
}

export function isLink(s: string) {
  return /^https?:\/\/\S+$/i.test(s.trim());
}

function objectiveLine(o: Objective, entries: Entry[], r: Range, status: Status, initials: string, ff: boolean): string {
  const inP = inRange(entries, r);
  const name = (ff && o.familyLanguage ? o.familyLanguage : o.description).replace(/\.\s*$/, "");
  const label = STATUS_LABELS[status];
  if (o.method === "observation") {
    if (!inP.length) return `${name}: No observations were recorded this period. Status: ${label}.`;
    const last = inP[inP.length - 1];
    return ff
      ? `${name}: Teachers wrote down ${inP.length} observations. The latest one (${fmtDate(last.date)}) says: "${last.text}". Status: ${label}.`
      : `${name}: Observed ${inP.length} times this period. Most recent observation (${fmtDate(last.date)}): "${last.text}". Status: ${label}.`;
  }
  const vals = inP.filter((e) => e.value != null).map((e) => e.value as number);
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
  const below = withStatus.filter((x) => x.status === "below").length;
  const more = withStatus.filter((x) => x.status === "needs_data").length;
  const total = withStatus.length;
  let overall = familyFriendly
    ? `Overall: ${student.initials} has reached ${met} of ${total} steps for this goal and is on track with ${on}.`
    : `${student.initials} has met ${met} of ${total} objectives and is on track in ${on} for this goal.`;
  const extra: string[] = [];
  if (below) extra.push(`${below} ${below === 1 ? "is" : "are"} below expected`);
  if (more) extra.push(`${more} ${more === 1 ? "needs" : "need"} more data`);
  if (extra.length) overall += familyFriendly ? ` We are still working on ${below + more}.` : ` Of the others, ${extra.join(" and ")}.`;
  return [...lines, overall].join("\n\n");
}

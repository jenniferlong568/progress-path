import { parseISO } from "date-fns";
import type { Entry, Goal, Student } from "./types";
import { RATING_LABELS } from "./types";
import { fmtDate } from "./dates";

export type GoalStatus = "on_track" | "needs_data" | "below" | "notes";

export const STATUS_LABELS: Record<GoalStatus, string> = {
  on_track: "On track",
  needs_data: "Needs more data",
  below: "Below expected",
  notes: "Notes only",
};

export function sortByDate(entries: Entry[]): Entry[] {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/**
 * Status rule:
 * - Observation goals → "Notes only".
 * - Fewer than 3 data points → "Needs more data".
 * - Otherwise compare the average of the 3 most recent results with where a straight
 *   line from baseline (baseline date) to target (target date) says the student should be
 *   on the most recent entry's date. Within 10% of the expected gain → "On track".
 */
export function goalStatus(goal: Goal, entries: Entry[]): GoalStatus {
  if (goal.method === "observation") return "notes";
  const vals = sortByDate(entries).filter((e) => e.value != null);
  if (vals.length < 3) return "needs_data";
  if (goal.baseline == null || goal.target == null || goal.target === goal.baseline) return "on_track";
  const last3 = vals.slice(-3);
  const recent = last3.reduce((s, e) => s + (e.value as number), 0) / last3.length;
  const t0 = parseISO(goal.baselineDate).getTime();
  const t1 = parseISO(goal.targetDate).getTime();
  const tNow = parseISO(vals[vals.length - 1].date).getTime();
  const elapsed = t1 > t0 ? Math.min(1, Math.max(0, (tNow - t0) / (t1 - t0))) : 1;
  const progress = (recent - goal.baseline) / (goal.target - goal.baseline);
  return progress >= elapsed - 0.1 ? "on_track" : "below";
}

export function formatValue(goal: Goal, e: Entry): string {
  if (goal.method === "observation") return e.text || "";
  if (e.value == null) return "—";
  if (goal.method === "percentage") {
    const pct = `${Math.round(e.value)}%`;
    return e.correct != null && e.total ? `${pct} (${e.correct}/${e.total})` : pct;
  }
  if (goal.method === "rating") return `${e.value} – ${RATING_LABELS[e.value] ?? ""}`;
  return String(e.value);
}

export function formatNumber(goal: Goal, v: number | null | undefined): string {
  if (v == null) return "—";
  if (goal.method === "percentage") return `${Math.round(v)}%`;
  if (goal.method === "rating") return `${Math.round(v * 10) / 10}`;
  return `${Math.round(v * 10) / 10}`;
}

export interface PeriodStats {
  count: number;
  first: Entry | null;
  last: Entry | null;
  low: number | null;
  high: number | null;
  avg: number | null;
}

export function periodStats(entries: Entry[], start: string, end: string): PeriodStats {
  const inP = sortByDate(entries).filter((e) => e.date >= start && e.date <= end);
  const vals = inP.filter((e) => e.value != null).map((e) => e.value as number);
  return {
    count: inP.length,
    first: inP[0] ?? null,
    last: inP[inP.length - 1] ?? null,
    low: vals.length ? Math.min(...vals) : null,
    high: vals.length ? Math.max(...vals) : null,
    avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null,
  };
}

/** Template-only summary text, built from recorded data. No interpretation. */
export function summaryTemplate(
  student: Student,
  goal: Goal,
  entries: Entry[],
  start: string,
  end: string,
  familyFriendly = false,
): string {
  const first = student.name.split(" ")[0];
  const s = periodStats(entries, start, end);
  const range = `${fmtDate(start)} to ${fmtDate(end)}`;
  if (s.count === 0) {
    return `No progress data was recorded for this goal between ${range}.`;
  }
  if (goal.method === "observation") {
    return familyFriendly
      ? `Between ${range}, ${first}'s teachers wrote down ${s.count} observations about this goal. The most recent one (${fmtDate(s.last!.date)}) says: "${s.last!.text}".`
      : `During this period (${range}), ${first} was observed ${s.count} times on this goal. The most recent observation (${fmtDate(s.last!.date)}) noted: "${s.last!.text}".`;
  }
  const f = (v: number | null) => formatNumber(goal, v);
  if (familyFriendly) {
    return `Between ${range}, we checked ${first}'s progress on this goal ${s.count} times. Scores went from as low as ${f(s.low)} to as high as ${f(s.high)}. The latest score was ${f(s.last!.value)}. When this goal started, the score was ${f(goal.baseline)}, and the goal is to reach ${f(goal.target)}.`;
  }
  return `During this period, ${first} was assessed ${s.count} times on this goal. Results ranged from ${f(s.low)} to ${f(s.high)}, with a most recent result of ${f(s.last!.value)} compared to a baseline of ${f(goal.baseline)} and a target of ${f(goal.target)}.`;
}

export function toCSV(rows: (string | number | null | undefined)[][]): string {
  return rows
    .map((r) =>
      r
        .map((c) => {
          const s = c == null ? "" : String(c);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
}

export function downloadFile(name: string, content: string, type = "text/csv") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

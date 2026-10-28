import { format, parseISO, isValid } from "date-fns";
import type { ReportingPeriod } from "./types";

export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return format(d, "yyyy-MM-dd");
}

export function fmtDate(iso: string | undefined | null): string {
  if (!iso) return "—";
  const d = parseISO(iso);
  return isValid(d) ? format(d, "MMM d, yyyy") : "—";
}

export function fmtShort(iso: string): string {
  const d = parseISO(iso);
  return isValid(d) ? format(d, "MMM d") : iso;
}

/** Default reporting periods: four quarters of the current school year (starts in August). */
export function defaultPeriods(ref = new Date()): ReportingPeriod[] {
  const y = ref.getMonth() >= 7 ? ref.getFullYear() : ref.getFullYear() - 1;
  const n = y + 1;
  return [
    { id: "q1", name: "Quarter 1", start: `${y}-08-15`, end: `${y}-10-31` },
    { id: "q2", name: "Quarter 2", start: `${y}-11-01`, end: `${n}-01-23` },
    { id: "q3", name: "Quarter 3", start: `${n}-01-24`, end: `${n}-04-03` },
    { id: "q4", name: "Quarter 4", start: `${n}-04-04`, end: `${n}-06-15` },
  ];
}

/** True when these are the old built-in trimester defaults, which are replaced by quarters. */
export function isOldTrimesterDefault(periods: ReportingPeriod[]): boolean {
  return periods.length === 3 && periods.every((p, i) => p.id === `p${i + 1}` && p.name === `Trimester ${i + 1}`);
}

export function periodForDate(periods: ReportingPeriod[], iso = todayISO()): ReportingPeriod | undefined {
  return periods.find((p) => p.start <= iso && iso <= p.end) ?? periods[0];
}

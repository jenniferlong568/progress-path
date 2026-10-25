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

/** Example reporting periods for the current school year (starts in August). */
export function defaultPeriods(ref = new Date()): ReportingPeriod[] {
  const y = ref.getMonth() >= 7 ? ref.getFullYear() : ref.getFullYear() - 1;
  const n = y + 1;
  return [
    { id: "p1", name: "Trimester 1", start: `${y}-08-15`, end: `${y}-11-20` },
    { id: "p2", name: "Trimester 2", start: `${y}-11-21`, end: `${n}-03-01` },
    { id: "p3", name: "Trimester 3", start: `${n}-03-02`, end: `${n}-06-15` },
  ];
}

export function periodForDate(periods: ReportingPeriod[], iso = todayISO()): ReportingPeriod | undefined {
  return periods.find((p) => p.start <= iso && iso <= p.end) ?? periods[0];
}

import { format, parseISO, isValid, parse } from "date-fns";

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

/** Accepts yyyy-mm-dd, m/d/yyyy, m/d/yy, "Oct 3, 2026" and Excel serial numbers. */
export function parseLooseDate(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number" && raw > 20000 && raw < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + raw * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  const formats = ["yyyy-MM-dd", "M/d/yyyy", "M/d/yy", "MMM d, yyyy", "MMMM d, yyyy", "M-d-yyyy"];
  for (const f of formats) {
    const d = parse(s, f, new Date());
    if (isValid(d) && d.getFullYear() > 1990 && d.getFullYear() < 2100) return format(d, "yyyy-MM-dd");
  }
  return null;
}

export interface PeriodPreset {
  label: string;
  start: string;
  end: string;
}

export function periodPresets(ref = new Date()): PeriodPreset[] {
  // School year starts in August.
  const y = ref.getMonth() >= 7 ? ref.getFullYear() : ref.getFullYear() - 1;
  const n = y + 1;
  return [
    { label: "Quarter 1", start: `${y}-08-15`, end: `${y}-10-31` },
    { label: "Quarter 2", start: `${y}-11-01`, end: `${n}-01-15` },
    { label: "Quarter 3", start: `${n}-01-16`, end: `${n}-03-31` },
    { label: "Quarter 4", start: `${n}-04-01`, end: `${n}-06-15` },
    { label: "Last 30 days", start: addDaysISO(format(ref, "yyyy-MM-dd"), -30), end: format(ref, "yyyy-MM-dd") },
  ];
}

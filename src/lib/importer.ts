import { format, isValid, parse, parseISO } from "date-fns";
import type { Entry, Goal, Objective, Source, Student } from "./types";
import { SOURCES } from "./types";

export const FIELDS = {
  student: "Student initials",
  objective: "Objective",
  date: "Date",
  result: "Result",
  source: "Evidence source",
  description: "Description of evidence",
  storedAt: "Where it is stored",
  notes: "Notes",
} as const;
export type FieldKey = keyof typeof FIELDS;
export type Mapping = (FieldKey | "ignore")[];
export type Rec = Record<FieldKey, string>;

const HINTS: Record<FieldKey, RegExp> = {
  student: /student|initials|name/i,
  objective: /objective|goal|skill|target behavior/i,
  date: /date|day|when/i,
  result: /result|score|value|correct|count|rating|observ|minutes|times/i,
  source: /source|type of evidence/i,
  description: /descr|what was|activity|task|collected|probe/i,
  storedAt: /stor|where|location|link|folder/i,
  notes: /note|comment/i,
};

/** Guess a field for each column from its header; each field is used at most once. */
export function suggestMapping(headers: string[]): Mapping {
  const used = new Set<FieldKey>();
  return headers.map((h) => {
    const k = (Object.keys(HINTS) as FieldKey[]).find((f) => !used.has(f) && HINTS[f].test(h));
    if (!k) return "ignore";
    used.add(k);
    return k;
  });
}

export function toRecords(rows: string[][], mapping: Mapping): Rec[] {
  return rows.map((r) => {
    const rec = Object.fromEntries(Object.keys(FIELDS).map((k) => [k, ""])) as Rec;
    mapping.forEach((f, i) => { if (f !== "ignore") rec[f] = String(r[i] ?? "").trim(); });
    return rec;
  });
}

const DATE_FORMATS = ["yyyy-MM-dd", "M/d/yyyy", "M/d/yy", "MM/dd/yyyy", "MMM d, yyyy", "MMMM d, yyyy", "d MMM yyyy"];
export function parseDate(s: string): string | null {
  const t = s.trim();
  if (!t) return null;
  if (/^\d{5}$/.test(t)) {
    // Excel serial day number.
    const d = new Date(Date.UTC(1899, 11, 30) + Number(t) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const iso = parseISO(t);
  if (isValid(iso)) return format(iso, "yyyy-MM-dd");
  for (const f of DATE_FORMATS) {
    const d = parse(t, f, new Date());
    if (isValid(d) && d.getFullYear() > 1990) return format(d, "yyyy-MM-dd");
  }
  return null;
}

export function matchSource(s: string): Source {
  const t = s.trim().toLowerCase();
  return SOURCES.find((x) => x.toLowerCase() === t) ?? SOURCES.find((x) => t && x.toLowerCase().startsWith(t.slice(0, 6))) ?? "Other";
}

export function findObjective(text: string, objs: Objective[]): Objective | undefined {
  const t = text.trim().toLowerCase();
  if (!t) return objs.length === 1 ? objs[0] : undefined;
  const hits = objs.filter((o) => o.id.toLowerCase() === t || o.description.toLowerCase() === t);
  if (hits.length) return hits[0];
  const partial = objs.filter((o) => o.description.toLowerCase().includes(t) || t.includes(o.description.toLowerCase().replace(/\.$/, "")));
  return partial.length === 1 ? partial[0] : undefined;
}

type Value = Pick<Entry, "value" | "correct" | "total">;
export function parseResult(o: Objective, s: string): Value | string {
  const t = s.trim();
  if (!t) return "Result is empty.";
  if (o.method === "trials" || o.method === "accuracy") {
    const frac = t.match(/^(\d+(?:\.\d+)?)\s*(?:\/|of|out of)\s*(\d+(?:\.\d+)?)$/i);
    if (frac) {
      const c = Number(frac[1]), tot = Number(frac[2]);
      if (tot <= 0 || c > tot) return "Correct responses can't be more than the total trials.";
      return o.method === "trials" ? { value: (c / tot) * 100, correct: c, total: tot } : { value: (c / tot) * 100 };
    }
    const n = Number(t.replace(/%$/, ""));
    if (isNaN(n) || n < 0 || n > 100) return "Use a percentage (0–100) or correct/total, like 8/10.";
    return { value: n };
  }
  const n = Number(t);
  if (isNaN(n) || n < 0) return "Result must be a number of 0 or more.";
  if (o.method === "rubric" && ![1, 2, 3, 4].includes(n)) return "Rubric score must be 1, 2, 3 or 4.";
  return { value: n };
}

export interface Checked {
  rec: Rec;
  problems: string[];
  entry?: Omit<Entry, "id">;
  studentId?: string;
}

export function validate(rec: Rec, students: Student[], goals: Goal[], objectives: Objective[], storedFallback = ""): Checked {
  const problems: string[] = [];
  const st = students.find((s) => s.initials.toLowerCase() === rec.student.trim().toLowerCase());
  if (!st) problems.push(rec.student ? `Unknown student “${rec.student}”.` : "Student is missing.");
  const objs = st ? objectives.filter((o) => goals.some((g) => g.id === o.goalId && g.studentId === st.id)) : [];
  const o = st ? findObjective(rec.objective, objs) : undefined;
  if (st && !o) problems.push(rec.objective ? `No objective for ${st.initials} matches “${rec.objective.slice(0, 40)}”.` : "Objective is missing.");
  const date = parseDate(rec.date);
  if (!date) problems.push(rec.date ? `Unrecognized date “${rec.date}”.` : "Date is missing.");
  const val = o ? parseResult(o, rec.result) : undefined;
  if (typeof val === "string") problems.push(val);
  if (problems.length || !o || !date || !val || typeof val === "string") return { rec, problems, studentId: st?.id };
  return {
    rec, problems, studentId: st!.id,
    entry: {
      objectiveId: o.id, date, source: matchSource(rec.source), description: rec.description || "Imported from spreadsheet",
      storedAt: rec.storedAt || storedFallback, notes: rec.notes, ...val,
    },
  };
}

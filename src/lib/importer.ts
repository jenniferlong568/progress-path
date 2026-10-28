/**
 * Spreadsheet import. Runs entirely in the browser: nothing is uploaded or sent anywhere.
 *
 * Rows are matched to students and objectives only when the match is exact. Anything the
 * import can't be sure of (which student or objective, a missing or unreadable date, a value
 * whose unit doesn't fit) becomes a question for the teacher instead of a guess.
 * Full student names are converted to initials and removed from the other text fields.
 */
import { format, isValid, parse, parseISO } from "date-fns";
import type { Entry, Goal, Objective, Source, Student } from "./types";
import { SOURCES, isPercent } from "./types";
import { initialsFrom } from "./migrate";

export const FIELDS = {
  student: "Student",
  objective: "Objective",
  date: "Date",
  value: "Value",
  notes: "Notes",
  description: "Description of evidence",
  source: "Evidence source",
  storedAt: "Where it is stored",
} as const;
export type FieldKey = keyof typeof FIELDS;
export type Mapping = (FieldKey | "ignore")[];
export type Rec = Record<FieldKey, string>;

/** Fields that must be matched to a column. Student is optional: if missing, we ask. */
export const REQUIRED: FieldKey[] = ["objective", "date", "value"];

const HINTS: Record<FieldKey, RegExp> = {
  student: /student|initials|name/i,
  objective: /objective|goal|skill|target behavior/i,
  date: /date|day|when/i,
  value: /value|result|score|correct|count|rating|minutes|times|wpm/i,
  notes: /note|comment/i,
  description: /descr|what was|activity|task|collected|probe/i,
  source: /source|type of evidence/i,
  storedAt: /stor|where|location|link|folder/i,
};

/** Suggest a field for each column from its heading; each field is used at most once. */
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

/* ---------- Names → initials ---------- */

/** True when a student cell holds more than two-letter initials, e.g. "Firstname Lastname" or a first name alone. */
export function looksLikeName(s: string): boolean {
  const t = s.trim();
  return !!t && !/^[A-Za-z]{2}$/.test(t) && !/^[A-Za-z]\.?\s*[A-Za-z]\.?$/.test(t) && /[A-Za-z]{2,}/.test(t);
}

/** "S. P." or "sp" → "SP"; a full name → its initials. */
export function toInitials(s: string): string {
  const t = s.trim();
  const dotted = t.match(/^([A-Za-z])\.?\s*([A-Za-z])\.?$/);
  return dotted ? (dotted[1] + dotted[2]).toUpperCase() : initialsFrom(t);
}

/** Replace each full name (and its parts) in free text with the student's initials. */
export function scrubNames(text: string, names: string[]): string {
  let out = text;
  for (const name of names) {
    const ini = initialsFrom(name);
    const parts = [name, ...name.split(/\s+/)].map((p) => p.replace(/[^A-Za-z'-]/g, "")).filter((p) => p.length >= 2);
    for (const p of [...new Set(parts)].sort((a, b) => b.length - a.length)) {
      out = out.replace(new RegExp(`\\b${p.replace(/[-']/g, "\\$&")}\\b`, "gi"), ini);
    }
  }
  return out;
}

/* ---------- Dates, sources, values ---------- */

const DATE_FORMATS = ["yyyy-MM-dd", "M/d/yyyy", "M/d/yy", "MM/dd/yyyy", "MMM d, yyyy", "MMMM d, yyyy", "d MMM yyyy"];
export function parseDate(s: string): string | null {
  const t = s.trim();
  if (!t) return null;
  if (/^\d{5}$/.test(t)) {
    // Excel serial day number.
    const d = new Date(Date.UTC(1899, 11, 30) + Number(t) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) {
    const iso = parseISO(t);
    return isValid(iso) ? format(iso, "yyyy-MM-dd") : null;
  }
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

type Value = Pick<Entry, "value" | "correct" | "total">;
/** A value that fits the objective's measurement, or the reason it doesn't. */
export function parseValue(o: Objective, raw: string): Value | { ask: string } {
  const t = raw.trim();
  if (!t) return { ask: "The value is empty." };
  const frac = t.match(/^(\d+(?:\.\d+)?)\s*(?:\/|of|out of)\s*(\d+(?:\.\d+)?)$/i);
  const pct = t.match(/^(\d+(?:\.\d+)?)\s*%$/);
  const num = t.match(/^(\d+(?:\.\d+)?)\s*([A-Za-z ]*)$/);
  if (isPercent(o.method)) {
    if (frac) {
      const c = Number(frac[1]), tot = Number(frac[2]);
      if (tot <= 0 || c > tot) return { ask: `“${t}” has more correct than total.` };
      return o.method === "trials" ? { value: (c / tot) * 100, correct: c, total: tot } : { value: (c / tot) * 100 };
    }
    const p = pct ? Number(pct[1]) : o.method === "accuracy" && num && !num[2] ? Number(num[1]) : null;
    if (p != null) return p <= 100 ? { value: p } : { ask: `“${t}” is more than 100%.` };
    return { ask: o.method === "trials" ? `“${t}” doesn't say how many trials. Enter correct / total (e.g. 8/10) or a percent (e.g. 80%).` : `“${t}” isn't a percent.` };
  }
  if (pct || frac) return { ask: `“${t}” looks like a percent or a fraction, but this objective is measured in ${o.unit}.` };
  if (!num) return { ask: `“${t}” isn't a number.` };
  const n = Number(num[1]);
  const suffix = num[2].trim().toLowerCase();
  const okSuffix = !suffix || o.unit.toLowerCase().includes(suffix) || (o.method === "duration" && /^min(ute)?s?$/.test(suffix)) || (o.method === "wpm" && /^(wpm|wcpm)$/.test(suffix));
  if (!okSuffix) return { ask: `“${t}” is in a different unit from this objective (${o.unit}).` };
  if (o.method === "rubric" && ![1, 2, 3, 4].includes(n)) return { ask: `“${t}” isn't a rubric score from 1 to 4.` };
  return { value: n };
}

/* ---------- Questions ---------- */

export type Question =
  | { id: string; kind: "student"; label: string; rows: number[]; suggestion?: string; fromName: boolean }
  | { id: string; kind: "objective"; studentId: string; raw: string; rows: number[] }
  | { id: string; kind: "date"; row: number; raw: string }
  | { id: string; kind: "value"; row: number; raw: string; objectiveId: string; reason: string };

/** The teacher's answers, by question id: a student id, objective id, date, value — or "skip". */
export type Answers = Record<string, string>;

export interface Analysis {
  questions: Question[];
  ready: { row: number; entry: Omit<Entry, "id">; studentId: string }[];
  skipped: number[];
  /** How many distinct full names were found and converted to initials */
  namesConverted: number;
}

interface Ctx { students: Student[]; goals: Goal[]; objectives: Objective[] }

const norm = (s: string) => s.trim().toLowerCase().replace(/\.$/, "");

/** Works out every row it can, and the questions still needed for the rest. */
export function analyze(recs: Rec[], ctx: Ctx, answers: Answers, storedFallback = ""): Analysis {
  const names = [...new Set(recs.map((r) => r.student.trim()).filter(looksLikeName))];
  const questions = new Map<string, Question>();
  const out: Analysis = { questions: [], ready: [], skipped: [], namesConverted: names.length };
  const ask = (q: Question) => {
    const prev = questions.get(q.id);
    if (prev && "rows" in prev && "rows" in q) prev.rows.push(...q.rows);
    else if (!prev) questions.set(q.id, q);
  };

  recs.forEach((rec, row) => {
    // 1. Student: exact initials only.
    const raw = rec.student.trim();
    const qid = `student:${norm(raw)}`;
    const sid = answers[qid] ?? (raw && !looksLikeName(raw) ? ctx.students.find((s) => s.initials === toInitials(raw))?.id : undefined);
    if (!sid) {
      const ini = raw ? toInitials(raw) : "";
      ask({
        id: qid, kind: "student", rows: [row], fromName: looksLikeName(raw),
        label: !raw ? "Rows with no student" : looksLikeName(raw) ? `A full name (hidden), converted to ${ini}` : `“${raw}”`,
        suggestion: ctx.students.find((s) => s.initials === ini)?.id,
      });
      return;
    }
    if (sid === "skip") return void out.skipped.push(row);

    // 2. Objective: exact id or description among this student's objectives.
    const objs = ctx.objectives.filter((o) => ctx.goals.some((g) => g.id === o.goalId && g.studentId === sid));
    const oq = `objective:${sid}:${norm(rec.objective)}`;
    const exact = objs.find((o) => norm(o.id) === norm(rec.objective) || norm(o.description) === norm(rec.objective));
    const oid = answers[oq] ?? exact?.id;
    if (!oid) {
      ask({ id: oq, kind: "objective", studentId: sid, raw: rec.objective, rows: [row] });
      return;
    }
    if (oid === "skip") return void out.skipped.push(row);
    const o = objs.find((x) => x.id === oid)!;

    // 3. Date.
    const dq = `date:${row}`;
    const date = answers[dq] ?? parseDate(rec.date);
    if (date === "skip") return void out.skipped.push(row);

    // 4. Value in the objective's unit.
    const vq = `value:${row}`;
    const parsed = parseValue(o, answers[vq] && answers[vq] !== "skip" ? answers[vq] : rec.value);
    if (answers[vq] === "skip") return void out.skipped.push(row);

    let missing = false;
    if (!date) { ask({ id: dq, kind: "date", row, raw: rec.date }); missing = true; }
    if ("ask" in parsed) { ask({ id: vq, kind: "value", row, raw: answers[vq] ?? rec.value, objectiveId: o.id, reason: parsed.ask }); missing = true; }
    if (missing || !date || "ask" in parsed) return;

    const scrub = (s: string) => scrubNames(s, names);
    out.ready.push({
      row, studentId: sid,
      entry: {
        objectiveId: o.id, date, ...parsed, source: matchSource(rec.source),
        description: scrub(rec.description) || "Imported from spreadsheet", storedAt: scrub(rec.storedAt) || storedFallback, notes: scrub(rec.notes),
      },
    });
  });
  out.questions = [...questions.values()];
  return out;
}

/** Objectives for a question, closest wording first. */
export function rankObjectives(raw: string, objs: Objective[]): Objective[] {
  const words = new Set(norm(raw).split(/\W+/).filter((w) => w.length > 2));
  const score = (o: Objective) => norm(o.description).split(/\W+/).filter((w) => words.has(w)).length;
  return [...objs].sort((a, b) => score(b) - score(a));
}

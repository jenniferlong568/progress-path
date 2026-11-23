import type { Entry, Goal, Objective, Report, ReportingPeriod, ReportSection, Student } from "./types";
import { uid } from "./store";
import { todayISO } from "./dates";
import { goalView } from "./stats";
import { goalStatement, type Version } from "./statement";
import es from "@/i18n/es";

/** A new draft report with no text yet; the report page fills it in from data. */
export function newReport(studentId: string, goalIds: string[], period: ReportingPeriod): Report {
  return {
    id: uid("r"), studentId, title: `${period.name} progress report`, periodId: period.id,
    start: period.start, end: period.end, goalIds, sections: [], familyFriendly: true,
    status: "draft", updatedAt: todayISO(),
  };
}

/** The student's draft report for a period, if there is one. */
export function draftFor(reports: Report[], studentId: string, periodId: string): Report | undefined {
  return reports.find((r) => r.studentId === studentId && r.periodId === periodId && r.status === "draft");
}

interface Data { goals: Goal[]; objectives: Objective[]; entries: Entry[] }

/** A section for every goal in the report, generated from data where none is saved yet. */
export function fillSections(r: Report, student: Student, data: Data, periodName: string, version: Version = r.familyFriendly ? "family" : "teacher"): ReportSection[] {
  const range = { start: r.start, end: r.end };
  return r.goalIds.flatMap((id) => {
    const goal = data.goals.find((g) => g.id === id);
    if (!goal) return [];
    const saved = r.sections.find((s) => s.goalId === id);
    if (saved) return [saved];
    const v = goalView(goal, data.objectives, data.entries, range);
    return [{ goalId: id, summary: goalStatement(student, v, range, { version, periodName }), version, comments: "" }];
  });
}

/**
 * Saves one goal's statement into the student's draft report for the period, creating the
 * report (with every goal) if needed. Returns the report.
 */
export function withStatement(existing: Report | undefined, student: Student, data: Data, period: ReportingPeriod, goalId: string, summary: string, version: Version): Report {
  const goalIds = data.goals.filter((g) => g.studentId === student.id).map((g) => g.id);
  const base = existing ?? newReport(student.id, goalIds, period);
  const r = { ...base, goalIds: base.goalIds.includes(goalId) ? base.goalIds : [...base.goalIds, goalId] };
  const sections = fillSections(r, student, data, period.name, version).map((s) => (s.goalId === goalId ? { ...s, summary, version } : s));
  return { ...r, sections, updatedAt: todayISO() };
}

const noPeriod = (t: string) => t.replace(/\.\s*$/, "");

/**
 * A saved Spanish statement can still contain English objective wording or units, written before
 * the Spanish versions were added. Swap them for the Spanish ones, keeping the teacher's other edits.
 */
export function withSpanishWording(text: string, objectives: Objective[], version: Version): string {
  const swaps: [string, string][] = [];
  for (const o of objectives) {
    if (o.familyLanguageEs) {
      const spanish = noPeriod(es.objectiveName(o, version));
      for (const english of [o.familyLanguage, o.description]) if (english) swaps.push([noPeriod(english), spanish]);
    }
    const unit = es.unitOf(o);
    if (unit !== o.unit) swaps.push([o.unit, unit]);
  }
  // Longest first, so an objective's wording is swapped before a unit inside it.
  swaps.sort((a, b) => b[0].length - a[0].length);
  return swaps.reduce((t, [from, to]) => (from && from !== to ? t.split(from).join(to) : t), text);
}

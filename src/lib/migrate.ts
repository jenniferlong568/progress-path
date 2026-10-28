/**
 * Upgrades data saved in a teacher's browser by earlier versions of the app.
 *
 * - v1 ("goalpost-demo-v1"): evidence was attached straight to goals and students had names.
 *   Each goal gets a default objective holding its measurement and evidence.
 * - v2 ("progresspath-demo-v2"): goals > objectives > evidence, but with the old measurement
 *   types, including text-only "observation notes".
 */
import type { Entry, Goal, Method, Objective, Report, ReportingPeriod, Source, Student } from "./types";
import { DEFAULT_UNITS, SOURCES, UNIT_EDITABLE } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Legacy = Record<string, any>;

export interface Migrated {
  students: Student[];
  goals: Goal[];
  objectives: Objective[];
  entries: Entry[];
  reports: Report[];
  periods?: ReportingPeriod[];
  /** Evidence records moved from a goal into its default objective. */
  movedFromGoals: number;
  /** Text-only observation entries turned into frequency counts with the text kept in notes. */
  observationsConverted: number;
}

/** "Sam P." → "SP", "jm" → "JM", "Sam" → "SA". Always two letters. */
export function initialsFrom(s: string): string {
  const letters = (w: string) => w.replace(/[^A-Za-z]/g, "");
  const words = String(s ?? "").trim().split(/\s+/).map(letters).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  const w = (words[0] ?? "").toUpperCase();
  return (w + "XX").slice(0, 2);
}

/** Map an old measurement type to the new list. */
export function migrateMethod(old: string, unit: string, entries: { total?: number }[]): Method {
  switch (old) {
    case "percentage": return entries.some((e) => e.total) ? "trials" : "accuracy";
    case "rating": return "rubric";
    case "duration": return "duration";
    case "frequency":
    case "observation": return "frequency";
    default: return /per minute|wpm/i.test(unit) ? "wpm" : "number";
  }
}

const source = (s: unknown): Source => (SOURCES as readonly string[]).includes(String(s)) ? (s as Source) : "Other";
const join = (...parts: (string | undefined | null | false)[]) => parts.filter(Boolean).join(" ");

function migrateEntry(e: Legacy, objectiveId: string, oldMethod: string): { entry: Entry; converted: boolean } {
  const converted = oldMethod === "observation";
  const extra = join(
    converted && e.text ? `Observation: ${e.text}` : "",
    e.minutes ? `Observed for ${e.minutes} minutes.` : "",
    e.outOf ? `Out of ${e.outOf} minutes.` : "",
    !converted && e.value == null ? "No value was recorded." : "",
  );
  return {
    converted,
    entry: {
      id: String(e.id), objectiveId, date: String(e.date), value: converted ? 1 : Number(e.value ?? 0),
      ...(e.total ? { correct: Number(e.correct ?? 0), total: Number(e.total) } : {}),
      source: source(e.source), description: String(e.description ?? "") || (converted ? "Observation" : "Moved from earlier version"),
      storedAt: String(e.storedAt ?? ""), notes: join(extra, e.notes), private: !!e.private,
    },
  };
}

function migrateObjective(o: Legacy, goalId: string, id: string, oldEntries: Legacy[]): Objective {
  const method = migrateMethod(o.method, o.unit ?? "", oldEntries);
  const obs = o.method === "observation";
  const unit = obs ? "times observed" : UNIT_EDITABLE[method] ? o.unit || DEFAULT_UNITS[method] || "points" : DEFAULT_UNITS[method];
  return {
    id, goalId,
    description: obs ? `${o.description} (converted from observation notes — please review)` : String(o.description),
    method, unit,
    baseline: Number(o.baseline ?? 0), baselineDate: String(o.baselineDate ?? ""),
    target: Number(o.target ?? (obs ? 1 : 0)), targetDate: String(o.targetDate ?? ""),
    familyLanguage: o.familyLanguage ?? o.plainLanguage ?? "",
  };
}

function migrateReport(r: Legacy): Report {
  return {
    id: r.id, studentId: r.studentId, title: r.title, periodId: r.periodId ?? "custom", start: r.start, end: r.end,
    goalIds: r.goalIds ?? [], sections: r.sections ?? [], familyFriendly: !!r.familyFriendly,
    status: r.status === "final" ? "final" : "draft", updatedAt: r.updatedAt,
  };
}

function migrateStudent(s: Legacy): Student {
  return {
    id: s.id, initials: initialsFrom(s.initials ?? s.name ?? ""), grade: Number(s.grade ?? 0), iepStart: s.iepStart ?? "",
    iepReview: s.iepReview ?? "", caseManager: s.caseManager ?? "", sharedWith: s.sharedWith ?? [],
  };
}

/** v1: evidence hangs off goals. Each goal gets one default objective. */
export function migrateV1(state: Legacy): Migrated {
  const goals: Goal[] = [], objectives: Objective[] = [], entries: Entry[] = [];
  let moved = 0, converted = 0;
  for (const g of state.goals ?? []) {
    goals.push({ id: g.id, studentId: g.studentId, area: g.area, description: g.description, familyLanguage: g.plainLanguage ?? "" });
    const oid = `${g.id}o1`;
    const ge = (state.entries ?? []).filter((e: Legacy) => e.goalId === g.id);
    objectives.push(migrateObjective(g, g.id, oid, ge));
    for (const e of ge) {
      const m = migrateEntry(e, oid, g.method);
      entries.push(m.entry);
      moved++;
      if (m.converted) converted++;
    }
  }
  return {
    students: (state.students ?? []).map(migrateStudent), goals, objectives, entries,
    reports: (state.reports ?? []).map(migrateReport), movedFromGoals: moved, observationsConverted: converted,
  };
}

/** v2: already hierarchical; convert measurement types and observation notes. */
export function migrateV2(state: Legacy): Migrated {
  const objectives: Objective[] = [], entries: Entry[] = [];
  let converted = 0;
  for (const o of state.objectives ?? []) {
    const oe = (state.entries ?? []).filter((e: Legacy) => e.objectiveId === o.id);
    objectives.push(migrateObjective(o, o.goalId, o.id, oe));
    for (const e of oe) {
      const m = migrateEntry(e, o.id, o.method);
      entries.push(m.entry);
      if (m.converted) converted++;
    }
  }
  return {
    students: (state.students ?? []).map(migrateStudent),
    goals: (state.goals ?? []).map((g: Legacy) => ({ id: g.id, studentId: g.studentId, area: g.area, description: g.description, familyLanguage: g.familyLanguage ?? g.plainLanguage ?? "" })),
    objectives, entries, reports: (state.reports ?? []).map(migrateReport), periods: state.periods,
    movedFromGoals: 0, observationsConverted: converted,
  };
}

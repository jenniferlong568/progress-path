/**
 * Sample student for the guided tour. The tour runs on the demo caseload (the teacher's own
 * data is put back when it ends), and adds this student one stage at a time so each step
 * shows a real page. Every stage is safe to run more than once.
 */
import { useStore } from "./store";
import { addDaysISO, todayISO } from "./dates";
import { parseISO } from "date-fns";
import { fillSections, newReport } from "./reports";
import type { Entry, Objective } from "./types";

export const TOUR = { student: "tour-s", goal: "tour-g", o1: "tour-o1", o2: "tour-o2", report: "tour-r" } as const;

export type Stage = "student" | "goal" | "objective" | "evidence" | "report";
const ORDER: Stage[] = ["student", "goal", "objective", "evidence", "report"];

/** Adds the sample student up to and including `stage`. */
export function ensureTourData(stage: Stage) {
  const upTo = ORDER.indexOf(stage);
  const st = useStore.getState();
  const period = st.periods.find((p) => p.id === st.currentPeriodId) ?? st.periods[0];
  const yearStart = st.periods[0].start;
  const yearEnd = st.periods[st.periods.length - 1].end;
  const has = <T extends { id: string }>(list: T[], id: string) => list.some((x) => x.id === id);
  let { students, goals, objectives, entries, reports } = st;

  if (!has(students, TOUR.student)) {
    students = [...students, { id: TOUR.student, initials: "TS", grade: 4, iepStart: yearStart, iepReview: addDaysISO(yearStart, 365), caseManager: "Ms. Rivera", sharedWith: [] }];
  }
  const o1: Objective = {
    id: TOUR.o1, goalId: TOUR.goal, description: "Will read a grade-level passage at 90 words correct per minute.", method: "wpm",
    unit: "words correct per minute", baseline: 50, baselineDate: yearStart, target: 90, targetDate: yearEnd,
    familyLanguage: "Reading out loud smoothly — about 90 correct words in one minute.",
    familyLanguageEs: "Leer en voz alta con fluidez, unas 90 palabras correctas en un minuto.", unitEs: "palabras correctas por minuto",
  };
  const o2: Objective = {
    id: TOUR.o2, goalId: TOUR.goal, description: "Will answer questions about a passage with 80% accuracy.", method: "accuracy",
    unit: "% accuracy", baseline: 40, baselineDate: yearStart, target: 80, targetDate: yearEnd,
    familyLanguage: "Answering questions about what was read.",
    familyLanguageEs: "Contestar preguntas sobre lo que leyó.",
  };
  if (upTo >= 1 && !has(goals, TOUR.goal)) {
    goals = [...goals, { id: TOUR.goal, studentId: TOUR.student, area: "Reading", description: "Will read grade-level text fluently and understand it.", familyLanguage: "Reading smoothly and understanding what was read.", familyLanguageEs: "Leer con fluidez y entender lo que lee." }];
    objectives = [...objectives, o1];
  }
  if (upTo >= 2 && !has(objectives, TOUR.o2)) objectives = [...objectives, o2];
  if (upTo >= 3 && !entries.some((e) => e.id.startsWith("tour-e"))) entries = [...entries, ...sampleEvidence([o1, o2], period)];
  if (upTo >= 4 && !has(reports, TOUR.report)) {
    const student = students.find((s) => s.id === TOUR.student)!;
    const r = { ...newReport(TOUR.student, [TOUR.goal], period), id: TOUR.report };
    reports = [...reports, { ...r, sections: fillSections(r, student, { goals, objectives, entries }, period.name) }];
  }
  useStore.setState({ students, goals, objectives, entries, reports });
}

/** Three results per objective in the current period, a little ahead of expected, so the goal shows On track. */
function sampleEvidence(objs: Objective[], period: { start: string; end: string }): Entry[] {
  const today = todayISO();
  const asOf = today < period.end ? today : period.end;
  const days = [-14, -8, -2].map((d) => addDaysISO(asOf, d)).map((d) => (d < period.start ? period.start : d));
  return objs.flatMap((o) => {
    const t0 = parseISO(o.baselineDate).getTime(), t1 = parseISO(o.targetDate).getTime();
    const expected = (d: string) => o.baseline + (o.target - o.baseline) * Math.min(1, Math.max(0, (parseISO(d).getTime() - t0) / (t1 - t0)));
    return days.map((date, k) => ({
      id: `tour-e-${o.id}-${k}`, objectiveId: o.id, date,
      value: Math.min(o.target - 1, Math.round(expected(asOf) * (1.02 + k * 0.02))),
      source: k === 1 ? "Work sample" : "Curriculum-based measure",
      description: o.method === "wpm" ? "1-minute timed reading" : "Comprehension check, 10 questions",
      storedAt: "Google Drive > Reading folder", notes: "",
    }));
  });
}

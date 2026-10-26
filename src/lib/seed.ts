import type { Entry, Goal, Method, Objective, Report, ReportingPeriod, Role, Source, Student } from "./types";
import { SOURCES } from "./types";
import { addDaysISO, defaultPeriods, todayISO } from "./dates";

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

type Trend = "up" | "flat" | "mixed" | "met";
interface ObjSpec {
  description: string;
  method: Method;
  unit: string;
  baseline: number | null;
  target: number | null;
  trend: Trend;
  family: string;
  evidence: string[];
  notes?: string[];
}
interface GoalSpec {
  area: string;
  description: string;
  family: string;
  objectives: ObjSpec[];
}

const READ: GoalSpec = {
  area: "Reading",
  description: "Will read grade-level text fluently and answer comprehension questions.",
  family: "Reading smoothly and understanding what was read.",
  objectives: [
    { description: "Will read a grade-level passage at 70 words correct per minute.", method: "count", unit: "words correct per minute", baseline: 52, target: 70, trend: "up", family: "Reading out loud smoothly — about 70 correct words in one minute.", evidence: ["1-minute timed reading, grade-level passage", "Cold read fluency probe", "Repeated reading check"] },
    { description: "Will answer literal comprehension questions with 80% accuracy.", method: "percentage", unit: "% of questions", baseline: 50, target: 80, trend: "mixed", family: "Answering questions about a story, getting 8 out of 10 right.", evidence: ["10 questions after guided reading", "Comprehension worksheet", "Exit ticket"] },
  ],
};
const MATH: GoalSpec = {
  area: "Math",
  description: "Will solve two-step word problems with 80% accuracy.",
  family: "Solving math story problems that take two steps.",
  objectives: [
    { description: "Will identify the operations needed in a word problem.", method: "percentage", unit: "% of problems", baseline: 40, target: 80, trend: "up", family: "Figuring out whether to add, subtract, multiply or divide.", evidence: ["Word problem sort", "Unit quiz section A", "Math journal page"] },
    { description: "Will solve two-step word problems correctly.", method: "percentage", unit: "% of problems", baseline: 30, target: 80, trend: "flat", family: "Getting the final answer right on two-step problems.", evidence: ["10-problem practice set", "Unit quiz section B", "Small-group check"] },
    { description: "Will show work using a visual model.", method: "rating", unit: "rating (1–4)", baseline: 1, target: 3, trend: "met", family: "Drawing a picture or model to show thinking.", evidence: ["Work sample with bar model", "Whiteboard check", "Math journal page"] },
  ],
};
const BEH: GoalSpec = {
  area: "Behavior",
  description: "Will remain on task during independent work.",
  family: "Staying focused on work when working alone.",
  objectives: [
    { description: "Will stay on task during independent work for 15 minutes.", method: "duration", unit: "minutes on task", baseline: 4, target: 15, trend: "up", family: "Working on their own for 15 minutes.", evidence: ["Timed independent work block", "Interval check during seatwork"] },
    { description: "Will need 2 or fewer adult prompts during a 30-minute work block.", method: "frequency", unit: "prompts per 30-minute block", baseline: 8, target: 2, trend: "mixed", family: "Needing fewer reminders from adults.", evidence: ["Tally sheet during work block", "Aide prompt log"] },
  ],
};
const COMM: GoalSpec = {
  area: "Communication",
  description: "Will initiate interactions with peers during unstructured time.",
  family: "Starting conversations and games with classmates.",
  objectives: [
    { description: "Will start a peer interaction during recess.", method: "frequency", unit: "interactions per recess", baseline: 0, target: 3, trend: "up", family: "Starting a game or talk with a classmate at recess.", evidence: ["Recess observation", "Lunch observation"] },
    { description: "Will join a group activity when invited.", method: "observation", unit: "notes", baseline: null, target: null, trend: "flat", family: "Joining in when friends invite them.", evidence: ["Recess observation", "Free-choice time"], notes: [
      "Watched peers play four square; did not join.",
      "Joined a tag game after a peer invited them.",
      "Asked a peer to share markers at art table.",
      "Approached a peer independently and asked to play.",
      "Stayed near peers but did not speak.",
      "Invited two classmates to play a board game.",
    ] },
  ],
};
const WRITE: GoalSpec = {
  area: "Writing",
  description: "Will write a paragraph with a topic sentence and 3 supporting details.",
  family: "Writing a paragraph with a main idea and three details.",
  objectives: [
    { description: "Will write a clear topic sentence.", method: "rating", unit: "rating (1–4)", baseline: 1, target: 4, trend: "up", family: "Starting with a sentence that tells the main idea.", evidence: ["Journal entry", "Paragraph writing prompt"] },
    { description: "Will include supporting details in a paragraph.", method: "count", unit: "supporting details per paragraph", baseline: 0, target: 3, trend: "flat", family: "Adding details that back up the main idea.", evidence: ["Paragraph writing prompt", "Science response"] },
  ],
};
const SOC: GoalSpec = {
  area: "Social skills",
  description: "Will use a coping strategy when frustrated.",
  family: "Using a calm-down strategy when upset.",
  objectives: [
    { description: "Will use a named coping strategy when frustrated.", method: "count", unit: "times strategy used per week", baseline: 1, target: 4, trend: "mixed", family: "Using deep breaths or a break card when upset.", evidence: ["Weekly check-in chart", "Counselor log"] },
    { description: "Will return to the task within 5 minutes after calming.", method: "rating", unit: "rating (1–4)", baseline: 1, target: 3, trend: "up", family: "Getting back to work after calming down.", evidence: ["Classroom observation", "Break log"] },
  ],
};

const STUDENTS: { initials: string; grade: number; goals: GoalSpec[]; shared: Role[] }[] = [
  { initials: "JM", grade: 3, goals: [READ, MATH, COMM], shared: ["gen_ed", "service_provider"] },
  { initials: "AK", grade: 5, goals: [MATH, BEH, WRITE], shared: ["gen_ed"] },
  { initials: "DT", grade: 2, goals: [READ, COMM], shared: ["service_provider"] },
  { initials: "PS", grade: 7, goals: [READ, SOC, BEH], shared: ["gen_ed"] },
  { initials: "EW", grade: 4, goals: [WRITE, MATH], shared: [] },
  { initials: "RL", grade: 8, goals: [SOC, COMM], shared: ["service_provider"] },
];

const STORED = [
  "Paper folder in classroom, Unit 3 binder",
  "https://drive.google.com/drive/folders/example-work-samples",
  "Data binder, tab 2",
  "Student portfolio (blue folder)",
];

export interface SeedData {
  students: Student[];
  goals: Goal[];
  objectives: Objective[];
  entries: Entry[];
  reports: Report[];
  periods: ReportingPeriod[];
}

export function buildSeed(today = todayISO()): SeedData {
  const r = rng(42);
  const students: Student[] = [];
  const goals: Goal[] = [];
  const objectives: Objective[] = [];
  const entries: Entry[] = [];
  const iepStart = addDaysISO(today, -80);
  STUDENTS.forEach((s, si) => {
    const sid = `s${si + 1}`;
    students.push({ id: sid, initials: s.initials, grade: s.grade, iepStart, iepReview: addDaysISO(iepStart, 365), caseManager: "Ms. Rivera", sharedWith: s.shared });
    s.goals.forEach((g, gi) => {
      const gid = `${sid}g${gi + 1}`;
      goals.push({ id: gid, studentId: sid, area: g.area, description: g.description, familyLanguage: g.family });
      g.objectives.forEach((o, oi) => {
        const oid = `${gid}o${oi + 1}`;
        objectives.push({
          id: oid, goalId: gid, description: o.description, method: o.method, unit: o.unit,
          baseline: o.baseline, baselineDate: addDaysISO(today, -75), target: o.target,
          targetDate: addDaysISO(iepStart, 330), familyLanguage: o.family,
        });
        const n = 6 + Math.floor(r() * 5);
        const trend: Trend = o.trend === "met" ? "met" : (si + gi + oi) % 4 === 0 ? "up" : o.trend;
        for (let k = 0; k < n; k++) {
          const daysAgo = Math.round(70 - (k * 68) / (n - 1));
          const date = addDaysISO(today, -Math.max(2, daysAgo));
          const frac = k / (n - 1);
          const source: Source = SOURCES[Math.floor(r() * 5)];
          const base = {
            id: `${oid}e${k + 1}`, objectiveId: oid, date, source,
            description: o.evidence[k % o.evidence.length],
            storedAt: STORED[Math.floor(r() * STORED.length)],
            notes: k === n - 1 ? "Used visual support." : "",
          };
          if (o.method === "observation") {
            entries.push({ ...base, value: null, text: o.notes![k % o.notes!.length], private: k === 1, notes: k === 1 ? "Discussed with SLP." : "" });
            continue;
          }
          const b = o.baseline!, span = o.target! - b;
          const gain = trend === "met" ? 1.1 : trend === "up" ? 0.75 : trend === "flat" ? 0.12 : 0.35;
          const noise = (r() - 0.5) * (trend === "mixed" ? 0.4 : 0.15);
          let v = b + span * (frac * gain + noise);
          if (o.method === "rating") {
            entries.push({ ...base, value: Math.min(4, Math.max(1, Math.round(v))) });
          } else if (o.method === "percentage") {
            const correct = Math.min(10, Math.max(0, Math.round((v / 100) * 10)));
            entries.push({ ...base, value: correct * 10, correct, total: 10 });
          } else if (o.method === "frequency") {
            entries.push({ ...base, value: Math.max(0, Math.round(v)), minutes: 30 });
          } else if (o.method === "duration") {
            v = Math.max(0, Math.round(v));
            entries.push({ ...base, value: v, outOf: 20 });
          } else {
            entries.push({ ...base, value: Math.max(0, Math.round(v)) });
          }
        }
      });
    });
  });
  return { students, goals, objectives, entries, reports: [], periods: defaultPeriods(new Date(today + "T12:00:00")) };
}

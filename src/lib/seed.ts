import type { Entry, Goal, Method, Report, Role, Source, Student } from "./types";
import { SOURCES } from "./types";
import { addDaysISO, todayISO } from "./dates";

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

type Trend = "up" | "flat" | "mixed";
interface GoalSpec {
  area: string;
  description: string;
  method: Method;
  baseline: number | null;
  target: number | null;
  trend: Trend;
  plain: string;
  notes?: string[];
}

const READ: GoalSpec = {
  area: "Reading",
  description: "Will read a grade-level passage at 90 words correct per minute.",
  method: "count",
  baseline: 52,
  target: 90,
  trend: "up",
  plain: "Reading out loud smoothly and quickly — the goal is 90 correct words in one minute.",
};
const MATH: GoalSpec = {
  area: "Math",
  description: "Will solve two-step word problems with 80% accuracy.",
  method: "percentage",
  baseline: 40,
  target: 80,
  trend: "mixed",
  plain: "Solving math story problems that take two steps, getting 8 out of 10 right.",
};
const BEH: GoalSpec = {
  area: "Behavior",
  description: "Will remain on task during independent work.",
  method: "rating",
  baseline: 1,
  target: 3,
  trend: "up",
  plain: "Staying focused on work when working alone, with less help from adults.",
};
const COMM: GoalSpec = {
  area: "Communication",
  description: "Will initiate a peer interaction during unstructured time.",
  method: "observation",
  baseline: null,
  target: null,
  trend: "flat",
  plain: "Starting a conversation or game with a classmate at recess or lunch.",
  notes: [
    "Watched peers play four square; did not join.",
    "Said hi to a classmate when prompted by aide.",
    "Asked a peer to share markers at art table.",
    "Joined a tag game after a peer invited them.",
    "Approached a peer independently and asked to play.",
    "Started a conversation about a video game at lunch.",
    "Stayed near peers but did not speak.",
    "Invited two classmates to play a board game.",
    "Asked a peer a question during free choice.",
  ],
};
const WRITE: GoalSpec = {
  area: "Writing",
  description: "Will write a paragraph with a topic sentence and 3 supporting details.",
  method: "rating",
  baseline: 1,
  target: 4,
  trend: "flat",
  plain: "Writing a paragraph with a main idea and three details that support it.",
};
const MATH2: GoalSpec = {
  area: "Math",
  description: "Will solve multi-digit multiplication problems with 85% accuracy.",
  method: "percentage",
  baseline: 30,
  target: 85,
  trend: "up",
  plain: "Multiplying bigger numbers correctly, about 8 or 9 out of 10 times.",
};
const SOC: GoalSpec = {
  area: "Social skills",
  description: "Will use a coping strategy when frustrated, in 4 of 5 opportunities.",
  method: "count",
  baseline: 1,
  target: 4,
  trend: "mixed",
  plain: "Using a calm-down strategy (like deep breaths) when upset.",
};
const READ2: GoalSpec = {
  area: "Reading",
  description: "Will answer inferential comprehension questions with 75% accuracy.",
  method: "percentage",
  baseline: 35,
  target: 75,
  trend: "flat",
  plain: "Answering 'why' and 'how' questions about a story, getting 3 out of 4 right.",
};

const STUDENTS: { name: string; grade: number; goals: GoalSpec[]; shared: Role[] }[] = [
  { name: "Maya R.", grade: 3, goals: [READ, MATH, COMM], shared: ["gen_ed", "service_provider"] },
  { name: "Jonah T.", grade: 5, goals: [MATH2, BEH, WRITE], shared: ["gen_ed"] },
  { name: "Aaliyah K.", grade: 2, goals: [READ, COMM], shared: ["service_provider"] },
  { name: "Diego M.", grade: 7, goals: [READ2, SOC, BEH, MATH], shared: ["gen_ed"] },
  { name: "Priya S.", grade: 4, goals: [WRITE, MATH2], shared: [] },
  { name: "Elijah W.", grade: 8, goals: [SOC, READ2, COMM], shared: ["service_provider"] },
];

export interface SeedData {
  students: Student[];
  goals: Goal[];
  entries: Entry[];
  reports: Report[];
}

export function buildSeed(today = todayISO()): SeedData {
  const r = rng(42);
  const students: Student[] = [];
  const goals: Goal[] = [];
  const entries: Entry[] = [];
  const iepStart = addDaysISO(today, -80);
  STUDENTS.forEach((s, si) => {
    const sid = `s${si + 1}`;
    students.push({
      id: sid,
      name: s.name,
      grade: s.grade,
      iepStart,
      iepReview: addDaysISO(iepStart, 365),
      caseManager: "Ms. Rivera",
      sharedWith: s.shared,
    });
    s.goals.forEach((g, gi) => {
      const gid = `${sid}g${gi + 1}`;
      // Vary baselines a little per student
      const shift = g.method === "count" && g.baseline! > 10 ? Math.round((r() - 0.5) * 10) : 0;
      const baseline = g.baseline == null ? null : g.baseline + shift;
      goals.push({
        id: gid,
        studentId: sid,
        area: g.area,
        description: g.description,
        method: g.method,
        baseline,
        baselineDate: addDaysISO(today, -75),
        target: g.target,
        targetDate: addDaysISO(iepStart, 330),
        plainLanguage: g.plain,
      });
      const n = 6 + Math.floor(r() * 7);
      // Some goals trend faster (on track), some slower
      const trend: Trend = (si + gi) % 4 === 0 ? "up" : g.trend;
      for (let k = 0; k < n; k++) {
        const daysAgo = Math.round(70 - (k * 68) / (n - 1)) ;
        const date = addDaysISO(today, -Math.max(1, daysAgo));
        const frac = k / (n - 1);
        const source: Source = SOURCES[Math.floor(r() * 5)];
        const id = `${gid}e${k + 1}`;
        if (g.method === "observation") {
          entries.push({
            id, goalId: gid, date, value: null,
            text: g.notes![k % g.notes!.length],
            source: k % 3 === 2 ? "Related service provider" : "Teacher observation",
            notes: k === 1 ? "Discussed with SLP." : "",
            private: k === 1,
          });
          continue;
        }
        const b = baseline!;
        const span = g.target! - b;
        const gain = trend === "up" ? 0.75 : trend === "flat" ? 0.15 : 0.35;
        const noise = (r() - 0.5) * (trend === "mixed" ? 0.5 : 0.18);
        let v = b + span * (frac * gain + noise);
        if (g.method === "rating") {
          v = Math.min(4, Math.max(1, Math.round(v)));
          entries.push({ id, goalId: gid, date, value: v, source, notes: "" });
        } else if (g.method === "percentage") {
          const total = 10;
          const correct = Math.min(10, Math.max(0, Math.round((v / 100) * total)));
          entries.push({ id, goalId: gid, date, value: (correct / total) * 100, correct, total, source, notes: k === n - 1 ? "Used visual organizer." : "" });
        } else {
          entries.push({ id, goalId: gid, date, value: Math.max(0, Math.round(v)), source, notes: k === 0 ? "Cold read." : "" });
        }
      }
    });
  });
  return { students, goals, entries, reports: [] };
}

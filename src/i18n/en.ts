/**
 * English text for progress statements and the printable progress report.
 * Every language file must have the same shape (see `Strings`).
 */
import type { Rating } from "@/lib/rating";
import type { Status, Trend } from "@/lib/stats";
import type { Goal, Method, Objective } from "@/lib/types";
import { fmtDate } from "@/lib/dates";

/** Facts about one objective, already formatted for the language. */
export interface ObjectiveFacts {
  n: number;
  name: string;
  initials: string;
  periodName: string;
  count: number;
  latest: string;
  baseline: string;
  target: string;
  /** e.g. "15–17 words correct per minute" */
  range: string;
  average: string;
  firstDate: string;
  lastDate: string;
  /** Latest result compared with the baseline, in the direction of the goal */
  change: "better" | "worse" | "same";
  trend: Trend;
  status: Status;
  /** e.g. "102%" of expected progress */
  share: string | null;
}

export interface GoalFacts {
  initials: string;
  rating: Rating;
  status: Status;
  total: number;
  met: number;
  onTrack: number;
}

const en = {
  lang: "en" as "en" | "es",
  /** Shown on generated text in languages other than English. */
  translationNote: "",
  /** Shown when some teacher-written text has no version in this language. */
  fallbackNote: "",
  /** Reporting period names as the teacher wrote them. */
  periodName: (name: string) => name,
  /** A person's name with any title (Ms., Mr.) in this language. */
  personName: (name: string) => name,
  /** Labels for typing Spanish wording on the Spanish report (unused in English). */
  spanishFields: { goal: "", objective: "", unit: "" },
  ratings: {
    met: "Goal met",
    sufficient: "Making sufficient progress to meet the goal by the end of the IEP",
    some: "Making progress but may not meet the goal",
    none: "Not making progress",
    not_introduced: "Not yet introduced",
    not_enough_data: "Not enough data yet to rate progress",
  } satisfies Record<Rating, string>,
  statuses: {
    on_track: "On track",
    slightly_below: "Slightly below",
    critically_below: "Critically below",
    needs_data: "Needs more data",
    met: "Goal met",
  } satisfies Record<Status, string>,
  trends: {
    improving: "improving",
    steady: "steady",
    declining: "declining",
    unknown: "not enough results to show a trend",
  } satisfies Record<Trend, string>,
  rubricValue: (v: string) => `${v} on the 1–4 rubric`,
  /** A number as written in this language (decimal point or comma). */
  num: (n: number) => String(n),
  noObjectives: "No objectives have been added to this goal yet.",
  date: (iso: string) => fmtDate(iso),
  unitOf: (o: Objective) => o.unit,
  /** Family version uses the family-friendly wording when there is one. */
  objectiveName: (o: Objective, version: "family" | "teacher") => (version === "family" && o.familyLanguage ? o.familyLanguage : o.description),
  goalName: (g: Goal, version: "family" | "teacher") => (version === "family" && g.familyLanguage ? g.familyLanguage : g.description),

  /** "How is this calculated?" explanations. */
  explain: {
    needsData: (count: number, min: number, label: string) => `${count} ${count === 1 ? "result" : "results"} in this reporting period. At least ${min} are needed → ${label}.`,
    met: (latest: string, target: string, label: string) => `Most recent result ${latest} has reached the target of ${target} → ${label}.`,
    headline: (avg: string, expected: string, label: string) => `Average ${avg} vs. expected ${expected} at this point → ${label}.`,
    share: (share: string | null, count: number, date: string) => `That is ${share ? `${share} of` : "far better than"} expected progress (${count} results this period; expected is for ${date}).`,
    line: (b: string, bDate: string, t: string, tDate: string) => `Expected follows a straight line from the baseline ${b} on ${bDate} to the target ${t} on ${tDate}.`,
    lowerIsBetter: "Lower is better here, so the comparison is expected ÷ average.",
    thresholds: (on: string, slightly: string, onMinus: number) => `On track is ${on} or more; Slightly below is ${slightly}–${onMinus}%; under ${slightly} is Critically below.`,
    goalRule: "A goal takes the status of its lowest objective.",
    lowest: (n: number, name: string, label: string) => `Lowest: Objective ${n} (${name}) → ${label}.`,
    noObjectives: "This goal has no objectives yet → Needs more data.",
    title: "How is this calculated?",
  },

  /** Fixed labels on the printable progress report. */
  report: {
    title: "IEP Progress Report",
    student: "Student (initials)",
    grade: "Grade",
    schoolYear: "School year",
    period: "Reporting period",
    reportDate: "Date of report",
    caseManager: "Case manager / teacher",
    annualGoal: (n: number, area: string) => `Annual goal ${n}: ${area}`,
    inFamilyWords: "In everyday words",
    measuredBy: "Measured by",
    rating: "Progress rating",
    objectives: "Objectives",
    objective: "Objective",
    baseline: "Baseline",
    target: "Target",
    current: "Current performance",
    dataPoints: "Data points",
    status: "Status",
    latestAndAverage: (latest: string, average: string) => `${latest} most recent; ${average} average`,
    noData: "No data this period",
    statement: "Progress statement",
    goalNotes: "Notes / next steps for this goal",
    notes: "Notes or next steps",
    signature: "Case manager / teacher signature",
    date: "Date",
    gradeValue: (g: number) => (g === 0 ? "Kindergarten" : String(g)),
    summary: "Summary",
    goal: "Goal",
    suggested: "(suggested from the data)",
    regenerate: "Regenerate this statement from the data",
    confirmRegenerate: "Rewrite this statement from the data? Your edits to it will be replaced.",
    track: {
      start: "Start",
      latest: "Most recent",
      expected: "Expected by now",
      goal: "Goal",
      results: (n: number, avg: string) => `${n} ${n === 1 ? "result" : "results"} this period · average ${avg}`,
      describe: (name: string, start: string, latest: string, expected: string, goal: string) =>
        `${name}: started at ${start}, most recent ${latest}, expected by now ${expected}, goal ${goal}.`,
    },
  },
  methods: {
    accuracy: "Percent accuracy",
    trials: "Correct responses out of total trials",
    wpm: "Words per minute",
    duration: "Minutes on task",
    frequency: "Frequency count",
    rubric: "Rubric score (1–4)",
    number: "Count",
  } satisfies Record<Method, string>,
  /** Goal area names (Reading, Math…) */
  area: (a: string) => a,

  /** Written for families: plain words, no jargon. */
  family: {
    noData: (f: ObjectiveFacts) => `${f.name}: No results were recorded for this step during ${f.periodName}.`,
    objective: (f: ObjectiveFacts) => {
      const change = f.change === "better" ? `, better than ${f.baseline} at the start` : f.change === "worse" ? `, compared with ${f.baseline} at the start` : `, the same as at the start`;
      const trend = { improving: "Results are getting better.", steady: "Results have stayed about the same.", declining: "Results have slipped lately.", unknown: "" }[f.trend];
      const status = {
        on_track: "This step is on track.",
        slightly_below: "This step is a little behind where we expected.",
        critically_below: "This step is well behind where we expected.",
        needs_data: "We need more results before we can say how this step is going.",
        met: "This step has been reached.",
      }[f.status];
      return [`${f.name}: ${f.initials} was checked ${f.count} ${f.count === 1 ? "time" : "times"} during ${f.periodName}.`,
        `The most recent result was ${f.latest}${change}. The goal is ${f.target}.`, trend, status].filter(Boolean).join(" ");
    },
    overall: (g: GoalFacts) => {
      const line = {
        met: `${g.initials} has met this goal.`,
        sufficient: `${g.initials} is making enough progress to meet this goal by the end of the IEP.`,
        some: `${g.initials} is making progress, but may not meet this goal by the end of the IEP without changes.`,
        none: `${g.initials} is not yet making progress on this goal.`,
        not_introduced: "Work on this goal has not started yet.",
        not_enough_data: `There is not enough information yet to say how ${g.initials} is doing on this goal.`,
      }[g.rating];
      const steps = g.total > 1 && g.met > 0 && g.rating !== "met" ? ` ${g.initials} has reached ${g.met} of ${g.total} steps.` : "";
      return `Overall: ${line}${steps}`;
    },
  },

  /** Written for teachers and IEP teams: numbers and terms. */
  teacher: {
    noData: (f: ObjectiveFacts) => `Objective ${f.n} — ${f.name}: no data points in ${f.periodName}. Status: Needs more data.`,
    objective: (f: ObjectiveFacts) =>
      `Objective ${f.n} — ${f.name}: ${f.count} data ${f.count === 1 ? "point" : "points"} (${f.firstDate} – ${f.lastDate}); ` +
      `range ${f.range}; average ${f.average}; most recent ${f.latest} (baseline ${f.baseline}, target ${f.target}). ` +
      `Trend: ${en.trends[f.trend]}. Status: ${en.statuses[f.status]}${f.share ? ` (${f.share} of expected progress)` : ""}.`,
    overall: (g: GoalFacts) =>
      `Progress rating: ${en.ratings[g.rating]}. Goal status: ${en.statuses[g.status]} (the goal takes its lowest objective's status). ` +
      `${g.met} of ${g.total} objectives met; ${g.onTrack} on track.`,
  },
};

export default en;
export type Strings = typeof en;

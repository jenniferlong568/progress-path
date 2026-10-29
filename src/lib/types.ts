/** What an objective measures. Every evidence entry records one number for it. */
export type Method = "accuracy" | "trials" | "wpm" | "duration" | "frequency" | "rubric" | "number";

export const METHOD_LABELS: Record<Method, string> = {
  accuracy: "Percent accuracy",
  trials: "Correct responses out of total trials",
  wpm: "Words per minute",
  duration: "Minutes on task",
  frequency: "Frequency count",
  rubric: "Rubric score (1–4)",
  number: "Other number (your own unit)",
};

/** Default unit for each measurement. Teachers can change it where `UNIT_EDITABLE` is true. */
export const DEFAULT_UNITS: Record<Method, string> = {
  accuracy: "% accuracy",
  trials: "% correct",
  wpm: "words per minute",
  duration: "minutes on task",
  frequency: "times",
  rubric: "rubric score (1–4)",
  number: "",
};

export const UNIT_EDITABLE: Record<Method, boolean> = {
  accuracy: false,
  trials: false,
  wpm: true,
  duration: true,
  frequency: true,
  rubric: false,
  number: true,
};

export const UNIT_EXAMPLES: Record<Method, string> = {
  accuracy: "% accuracy",
  trials: "% correct",
  wpm: "words correct per minute",
  duration: "minutes on task",
  frequency: "prompts per 30-minute block",
  rubric: "rubric score (1–4)",
  number: "supporting details per paragraph",
};

/** Methods whose value is a percentage (0–100). */
export const isPercent = (m: Method) => m === "accuracy" || m === "trials";

export const RUBRIC_LABELS: Record<number, string> = {
  1: "Needs full support",
  2: "Needs some support",
  3: "Mostly independent",
  4: "Independent",
};

export const SOURCES = [
  "Teacher observation",
  "Work sample",
  "Classroom assessment",
  "Curriculum-based measure",
  "Related service provider",
  "Other",
] as const;
export type Source = (typeof SOURCES)[number];

export const GOAL_AREAS = [
  "Reading",
  "Writing",
  "Math",
  "Behavior",
  "Communication",
  "Social-emotional skills",
  "Motor skills",
  "Independence",
] as const;

export type Role = "case_manager" | "gen_ed" | "service_provider";
export const ROLE_LABELS: Record<Role, string> = {
  case_manager: "Case manager",
  gen_ed: "Gen ed teacher",
  service_provider: "Service provider",
};

export interface Student {
  id: string;
  /** Exactly two uppercase letters. Students are identified by initials only. */
  initials: string;
  grade: number;
  iepStart: string;
  iepReview: string;
  caseManager: string;
  sharedWith: Role[];
}

export interface Goal {
  id: string;
  studentId: string;
  area: string;
  description: string;
  familyLanguage?: string;
  /** Optional Spanish family-friendly wording, written by the teacher */
  familyLanguageEs?: string;
}

export interface Objective {
  id: string;
  goalId: string;
  description: string;
  method: Method;
  unit: string;
  baseline: number;
  baselineDate: string;
  target: number;
  targetDate: string;
  familyLanguage?: string;
  /** Optional Spanish family-friendly wording, written by the teacher */
  familyLanguageEs?: string;
  /** Optional unit in Spanish, e.g. "palabras correctas por minuto" */
  unitEs?: string;
}

export interface Entry {
  id: string;
  objectiveId: string;
  date: string;
  /** The number measured, in the objective's unit (a percentage for accuracy and trials). */
  value: number;
  /** trials only */
  correct?: number;
  total?: number;
  source: Source;
  /** Description of the evidence, e.g. "1-minute timed reading". */
  description: string;
  /** A link or a note saying where the work sample or data lives. */
  storedAt: string;
  notes: string;
  private?: boolean;
}

export interface ReportingPeriod {
  id: string;
  name: string;
  start: string;
  end: string;
}

export interface ReportSection {
  goalId: string;
  /** The progress statement (narrative), editable by the teacher. */
  summary: string;
  /** "family" (default) or "teacher" wording */
  version?: "family" | "teacher";
  /** The statement in Spanish, generated from Spanish templates and editable */
  summaryEs?: string;
  /** Notes or next steps for this goal */
  comments: string;
  /** The same notes for the Spanish report */
  commentsEs?: string;
  /** Progress rating chosen by the teacher; when empty the suggested rating is used */
  rating?: import("./rating").Rating;
}

export interface Report {
  id: string;
  studentId: string;
  title: string;
  /** id of a ReportingPeriod or "custom" */
  periodId: string;
  start: string;
  end: string;
  goalIds: string[];
  sections: ReportSection[];
  familyFriendly: boolean;
  status: "draft" | "final";
  updatedAt: string;
  /** Printed on the report; defaults to the student's case manager */
  teacherName?: string;
  /** Date printed on the report; defaults to today */
  reportDate?: string;
  /** Overall notes or next steps */
  notes?: string;
  /** The same notes for the Spanish report */
  notesEs?: string;
  /** Language of the printed report */
  language?: "en" | "es";
}

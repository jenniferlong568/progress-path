export type Method = "count" | "percentage" | "frequency" | "duration" | "rating" | "observation";

export const METHOD_LABELS: Record<Method, string> = {
  count: "Count",
  percentage: "Percentage (correct / total)",
  frequency: "Frequency (times in an observation)",
  duration: "Duration (minutes)",
  rating: "Rating scale (1–4)",
  observation: "Observation notes",
};

export const UNIT_EXAMPLES: Record<Method, string> = {
  count: "words correct per minute",
  percentage: "% of trials",
  frequency: "times per 30-minute observation",
  duration: "minutes on task",
  rating: "rating (1–4)",
  observation: "notes",
};

export const RATING_LABELS: Record<number, string> = {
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
  "Social skills",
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
  /** Two uppercase letters. Students are identified by initials only. */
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
}

export interface Objective {
  id: string;
  goalId: string;
  description: string;
  method: Method;
  unit: string;
  baseline: number | null;
  baselineDate: string;
  target: number | null;
  targetDate: string;
  familyLanguage?: string;
}

export interface Entry {
  id: string;
  objectiveId: string;
  date: string;
  /** count, %, times observed, minutes or rating; null for observation notes */
  value: number | null;
  correct?: number;
  total?: number;
  /** frequency: observation length in minutes */
  minutes?: number;
  /** duration: optional total minutes */
  outOf?: number;
  text?: string;
  source: Source;
  description: string;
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
  summary: string;
  comments: string;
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
}

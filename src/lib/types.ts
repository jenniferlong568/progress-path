export type Method = "count" | "percentage" | "rating" | "observation";

export const METHOD_LABELS: Record<Method, string> = {
  count: "Count",
  percentage: "Percentage (correct / total)",
  rating: "Rating scale (1–4)",
  observation: "Observation notes",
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
  name: string;
  grade: number;
  iepStart: string;
  iepReview: string;
  caseManager: string;
  /** Roles (other than case manager) that have been given read-only access. */
  sharedWith: Role[];
}

export interface Goal {
  id: string;
  studentId: string;
  area: string;
  description: string;
  method: Method;
  baseline: number | null;
  baselineDate: string;
  target: number | null;
  targetDate: string;
  /** Plain-language explanation for the family-friendly report. */
  plainLanguage?: string;
}

export interface Entry {
  id: string;
  goalId: string;
  date: string; // yyyy-mm-dd
  value: number | null; // count, % or rating; null for observation
  correct?: number;
  total?: number;
  text?: string;
  source: Source;
  notes: string;
  private?: boolean;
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
  periodLabel: string;
  start: string;
  end: string;
  goalIds: string[];
  sections: ReportSection[];
  familyFriendly: boolean;
  status: "draft" | "final";
  updatedAt: string;
}

import type { Objective } from "./types";
import { DEFAULT_UNITS } from "./types";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const withOwnUnit = (name: string, o: Pick<Objective, "method" | "unit">) =>
  o.unit && o.unit.toLowerCase() !== DEFAULT_UNITS[o.method].toLowerCase() && o.unit.toLowerCase() !== name.toLowerCase()
    ? `${name} (${o.unit})`
    : name;

/** The name of what is measured, with its unit — used for form fields, table headings and graph axes. */
export function resultLabel(o: Pick<Objective, "method" | "unit">): string {
  switch (o.method) {
    case "accuracy": return "Percent accuracy (%)";
    case "trials": return "Correct responses out of total trials (% correct)";
    case "wpm": return withOwnUnit("Words per minute", o);
    case "duration": return withOwnUnit("Minutes on task", o);
    case "frequency": return `Frequency count (${o.unit || "times"})`;
    case "rubric": return "Rubric score (1–4)";
    default: return cap(o.unit || "Number");
  }
}

/** Short help shown under the evidence fields. */
export function resultHelp(o: Pick<Objective, "method" | "unit">): string {
  switch (o.method) {
    case "accuracy": return "Enter the percent the student got right (0–100).";
    case "trials": return "Enter how many responses were correct and how many trials there were. The percent is calculated for you.";
    case "wpm": return "Enter the number of words read correctly in one minute.";
    case "duration": return "Enter how many minutes the student stayed on task.";
    case "frequency": return `Count how many times it happened (${o.unit || "times"}).`;
    case "rubric": return "Choose the rubric level that best matches the work.";
    default: return `Enter the number of ${o.unit || "units"}.`;
  }
}

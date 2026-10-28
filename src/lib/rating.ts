/**
 * The progress rating printed for each goal on a progress report, using the usual
 * IEP progress-report scale. It is suggested from the data; the teacher can change it.
 */
import { inRange, trendOf, type GoalView, type Range } from "./stats";

export type Rating = "sufficient" | "some" | "none" | "met" | "not_introduced" | "not_enough_data";
export const RATINGS: Rating[] = ["met", "sufficient", "some", "none", "not_introduced", "not_enough_data"];

/** Suggest a rating from the goal's status (its lowest objective) and that objective's trend. */
export function suggestRating(v: GoalView, r: Range): Rating {
  if (!v.objectives.some((x) => x.entries.length)) return "not_introduced";
  switch (v.status) {
    case "met": return "met";
    case "on_track": return "sufficient";
    case "slightly_below": return "some";
    case "needs_data": return "not_enough_data";
    case "critically_below": {
      const lowest = v.objectives.find((x) => x.status === "critically_below")!;
      return trendOf(lowest.o, inRange(lowest.entries, r)) === "improving" ? "some" : "none";
    }
  }
}

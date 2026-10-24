import { describe, expect, it } from "vitest";
import { goalStatus } from "@/lib/stats";
import type { Entry, Goal } from "@/lib/types";

const goal: Goal = { id: "g", studentId: "s", area: "Reading", description: "", method: "count", baseline: 50, baselineDate: "2026-01-01", target: 90, targetDate: "2026-12-31" };
const e = (date: string, value: number): Entry => ({ id: date, goalId: "g", date, value, source: "Other", notes: "" });

describe("goal status", () => {
  it("needs more data under 3 entries", () => {
    expect(goalStatus(goal, [e("2026-02-01", 60), e("2026-03-01", 61)])).toBe("needs_data");
  });
  it("below expected when flat at baseline mid-year", () => {
    expect(goalStatus(goal, [e("2026-06-01", 50), e("2026-06-15", 51), e("2026-07-01", 50)])).toBe("below");
  });
  it("on track when ahead of the line", () => {
    expect(goalStatus(goal, [e("2026-06-01", 75), e("2026-06-15", 76), e("2026-07-01", 78)])).toBe("on_track");
  });
});

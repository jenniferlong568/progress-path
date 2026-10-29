import { describe, expect, it } from "vitest";
import { checkObjective, combineStatus, explainObjective, objectiveStatus } from "@/lib/stats";
import type { Entry, Objective } from "@/lib/types";

// Straight line from 40% on Jan 1 to 80% on Dec 31: expected is ~60% on Jul 1.
const o: Objective = { id: "o", goalId: "g", description: "", method: "accuracy", unit: "% accuracy", baseline: 40, baselineDate: "2026-01-01", target: 80, targetDate: "2026-12-31" };
const period = { start: "2026-01-01", end: "2026-12-31" };
const today = "2026-07-01";
const e = (date: string, value: number): Entry => ({ id: date, objectiveId: "o", date, value, source: "Other", description: "", storedAt: "", notes: "" });
const three = (a: number, b: number, c: number) => [e("2026-06-01", a), e("2026-06-15", b), e("2026-06-30", c)];

describe("objective status", () => {
  it("needs more data under 3 entries in the period", () => {
    expect(objectiveStatus(o, [e("2026-02-01", 60), e("2026-03-01", 61)], period, today)).toBe("needs_data");
  });
  it("ignores entries outside the reporting period", () => {
    expect(objectiveStatus(o, three(60, 60, 60), { start: "2026-06-10", end: "2026-12-31" }, today)).toBe("needs_data");
  });
  it("goal met when the latest result reaches the target", () => {
    expect(objectiveStatus(o, three(60, 70, 80), period, today)).toBe("met");
  });
  it("on track at 90% or more of expected", () => {
    const c = checkObjective(o, three(54, 56, 58), period, today);
    expect(c.expected).toBeCloseTo(60, 0);
    expect(c.average).toBe(56);
    expect(c.status).toBe("on_track");
  });
  it("slightly below at 70–89% of expected", () => {
    expect(objectiveStatus(o, three(48, 50, 52), period, today)).toBe("slightly_below");
  });
  it("critically below under 70% of expected", () => {
    expect(objectiveStatus(o, three(38, 40, 41), period, today)).toBe("critically_below");
  });
  it("flips the comparison when lower is better", () => {
    // 8 prompts → 2 prompts; expected ~5 on Jul 1.
    const fewer: Objective = { ...o, method: "frequency", unit: "prompts", baseline: 8, target: 2 };
    expect(objectiveStatus(fewer, three(5, 5, 5), period, today)).toBe("on_track");
    expect(objectiveStatus(fewer, three(8, 8, 8), period, today)).toBe("critically_below");
  });
  it("explains with the numbers", () => {
    const lines = explainObjective(o, checkObjective(o, three(48, 50, 52), period, today));
    expect(lines[0]).toMatch(/^Average 50% vs\. expected 60% at this point → Slightly below\.$/);
  });
});

describe("goal status", () => {
  it("takes the lowest objective's status", () => {
    expect(combineStatus(["met", "on_track"])).toBe("on_track");
    expect(combineStatus(["on_track", "needs_data"])).toBe("needs_data");
    expect(combineStatus(["needs_data", "slightly_below"])).toBe("slightly_below");
    expect(combineStatus(["slightly_below", "critically_below", "met"])).toBe("critically_below");
    expect(combineStatus(["met", "met"])).toBe("met");
  });
});

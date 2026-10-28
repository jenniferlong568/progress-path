import { describe, expect, it } from "vitest";
import { combineStatus, objectiveStatus } from "@/lib/stats";
import type { Entry, Objective } from "@/lib/types";

const o: Objective = { id: "o", goalId: "g", description: "", method: "wpm", unit: "words per minute", baseline: 50, baselineDate: "2026-01-01", target: 90, targetDate: "2026-12-31" };
const period = { start: "2026-01-01", end: "2026-12-31" };
const today = "2026-07-01";
const e = (date: string, value: number): Entry => ({ id: date, objectiveId: "o", date, value, source: "Other", description: "", storedAt: "", notes: "" });

describe("objective status", () => {
  it("needs more data under 3 entries", () => {
    expect(objectiveStatus(o, [e("2026-02-01", 60), e("2026-03-01", 61)], period, today)).toBe("needs_data");
  });
  it("goal met when latest result reaches target", () => {
    expect(objectiveStatus(o, [e("2026-06-01", 60), e("2026-06-15", 70), e("2026-06-30", 90)], period, today)).toBe("met");
  });
  it("below expected when flat at baseline mid-year", () => {
    expect(objectiveStatus(o, [e("2026-06-01", 50), e("2026-06-15", 51), e("2026-06-30", 50)], period, today)).toBe("below");
  });
  it("on track when last-3 average is above the line", () => {
    expect(objectiveStatus(o, [e("2026-06-01", 75), e("2026-06-15", 76), e("2026-06-30", 78)], period, today)).toBe("on_track");
  });
  it("ignores entries outside the reporting period", () => {
    expect(objectiveStatus(o, [e("2026-06-01", 75), e("2026-06-15", 76), e("2026-06-30", 78)], { start: "2026-06-10", end: "2026-12-31" }, today)).toBe("needs_data");
  });
});

describe("goal status", () => {
  it("met only when all objectives are met", () => {
    expect(combineStatus(["met", "met"])).toBe("met");
    expect(combineStatus(["met", "on_track"])).toBe("on_track");
  });
  it("needs data beats below expected", () => {
    expect(combineStatus(["below", "needs_data"])).toBe("needs_data");
    expect(combineStatus(["below", "on_track"])).toBe("below");
  });
});

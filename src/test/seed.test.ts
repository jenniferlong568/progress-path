import { describe, expect, it } from "vitest";
import { buildSeed, DEMO_EXPECTED } from "@/lib/seed";
import { goalView } from "@/lib/stats";

const DATES = ["2026-10-28", "2026-12-10", "2027-02-20", "2027-05-01", "2026-11-05", "2027-01-26"];

describe("demo data", () => {
  it.each(DATES)("shows its intended statuses on %s", (today) => {
    const d = buildSeed(today);
    const period = d.periods.find((p) => p.id === d.currentPeriodId)!;
    const got = d.students.map((s) =>
      d.goals.filter((g) => g.studentId === s.id).map((g) => goalView(g, d.objectives, d.entries, period, today < period.end ? today : period.end).objectives.map((x) => x.status)),
    );
    expect(got).toEqual(DEMO_EXPECTED);
  });

  it("covers every goal status, uses quarters and initials only", () => {
    const today = "2026-10-28";
    const d = buildSeed(today);
    const period = d.periods.find((p) => p.id === d.currentPeriodId)!;
    const goalStatuses = new Set(d.goals.map((g) => goalView(g, d.objectives, d.entries, period, today).status));
    expect([...goalStatuses].sort()).toEqual(["critically_below", "met", "needs_data", "on_track", "slightly_below"]);
    expect(d.periods.map((p) => p.name)).toEqual(["Quarter 1", "Quarter 2", "Quarter 3", "Quarter 4"]);
    expect(d.students.every((s) => /^[A-Z]{2}$/.test(s.initials))).toBe(true);
    for (const g of d.goals) {
      const n = d.objectives.filter((o) => o.goalId === g.id).length;
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(3);
    }
    expect(new Set(d.objectives.map((o) => o.method)).size).toBeGreaterThanOrEqual(6);
  });
});

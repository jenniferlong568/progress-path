import { describe, expect, it } from "vitest";
import { parseDate, parseResult, suggestMapping, toRecords, validate } from "@/lib/importer";
import type { Goal, Objective, Student } from "@/lib/types";

const student: Student = { id: "s1", initials: "JM", grade: 3, iepStart: "2026-01-01", iepReview: "2027-01-01", caseManager: "", sharedWith: [] };
const goal: Goal = { id: "g1", studentId: "s1", area: "Reading", description: "" };
const pct: Objective = { id: "o1", goalId: "g1", description: "Will answer questions with 80% accuracy.", method: "trials", unit: "% correct", baseline: 50, baselineDate: "2026-01-01", target: 80, targetDate: "2026-12-01" };
const rating: Objective = { ...pct, id: "o2", description: "Will show work using a visual model.", method: "rubric", unit: "rubric score (1–4)" };

describe("import", () => {
  it("suggests columns from headers", () => {
    expect(suggestMapping(["Student", "Objective", "Date", "Score", "Comments", "Junk"])).toEqual(["student", "objective", "date", "result", "notes", "ignore"]);
  });
  it("parses common date formats", () => {
    expect(parseDate("2026-03-04")).toBe("2026-03-04");
    expect(parseDate("3/4/2026")).toBe("2026-03-04");
    expect(parseDate("13/45/2024")).toBeNull();
  });
  it("parses correct/total as a percentage", () => {
    expect(parseResult(pct, "8/10")).toMatchObject({ value: 80, correct: 8, total: 10 });
    expect(parseResult(pct, "11/10")).toBeTypeOf("string");
    expect(parseResult(rating, "5")).toBeTypeOf("string");
  });
  it("validates a row into an entry, and reports problems", () => {
    const [ok, bad] = toRecords([["jm", "visual model", "2026-03-04", "3"], ["ZZ", "x", "nope", "1"]], ["student", "objective", "date", "result"]);
    const a = validate(ok, [student], [goal], [pct, rating]);
    expect(a.problems).toEqual([]);
    expect(a.entry).toMatchObject({ objectiveId: "o2", date: "2026-03-04", value: 3 });
    const b = validate(bad, [student], [goal], [pct, rating]);
    expect(b.entry).toBeUndefined();
    expect(b.problems.length).toBe(2);
  });
});

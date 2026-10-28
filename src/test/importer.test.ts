import { describe, expect, it } from "vitest";
import { analyze, looksLikeName, parseDate, parseValue, scrubNames, suggestMapping, toInitials, toRecords } from "@/lib/importer";
import type { Goal, Objective, Student } from "@/lib/types";

const student: Student = { id: "s1", initials: "JM", grade: 3, iepStart: "2026-01-01", iepReview: "2027-01-01", caseManager: "", sharedWith: [] };
const goal: Goal = { id: "g1", studentId: "s1", area: "Reading", description: "" };
const trials: Objective = { id: "o1", goalId: "g1", description: "Will answer questions with 80% accuracy.", method: "trials", unit: "% correct", baseline: 50, baselineDate: "2026-01-01", target: 80, targetDate: "2026-12-01" };
const wpm: Objective = { ...trials, id: "o2", description: "Will read 70 words correct per minute.", method: "wpm", unit: "words correct per minute" };
const ctx = { students: [student], goals: [goal], objectives: [trials, wpm] };
const map = ["student", "objective", "date", "value", "notes"] as const;
const recs = (rows: string[][]) => toRecords(rows, [...map]);

describe("reading the file", () => {
  it("suggests columns from headings", () => {
    expect(suggestMapping(["Student", "Objective", "Date", "Score", "Comments", "Junk"])).toEqual(["student", "objective", "date", "value", "notes", "ignore"]);
  });
  it("reads common date formats and rejects impossible ones", () => {
    expect(parseDate("2026-03-04")).toBe("2026-03-04");
    expect(parseDate("3/4/2026")).toBe("2026-03-04");
    expect(parseDate("13/45/2024")).toBeNull();
  });
  it("checks values against the objective's unit", () => {
    expect(parseValue(trials, "8/10")).toMatchObject({ value: 80, correct: 8, total: 10 });
    expect(parseValue(trials, "8")).toHaveProperty("ask"); // correct or percent? ask
    expect(parseValue(wpm, "45%")).toHaveProperty("ask"); // percent for a words-per-minute objective
    expect(parseValue(wpm, "45 wpm")).toEqual({ value: 45 });
    expect(parseValue(wpm, "45 minutes")).toHaveProperty("ask");
  });
});

describe("names", () => {
  it("spots full names and converts them to initials", () => {
    expect(looksLikeName("Sam Patel")).toBe(true);
    expect(looksLikeName("JM")).toBe(false);
    expect(looksLikeName("J.M.")).toBe(false);
    expect(toInitials("Sam Patel")).toBe("SP");
    expect(toInitials("j. m.")).toBe("JM");
  });
  it("removes names from free text", () => {
    expect(scrubNames("Sam did well; Patel family called", ["Sam Patel"])).toBe("SP did well; SP family called");
    expect(scrubNames("Sample was fine", ["Sam Patel"])).toBe("Sample was fine");
  });
});

describe("questions instead of guesses", () => {
  it("imports exact matches straight away", () => {
    const a = analyze(recs([["JM", "Will read 70 words correct per minute.", "2026-03-04", "64", "ok"]]), ctx, {});
    expect(a.questions).toEqual([]);
    expect(a.ready[0].entry).toMatchObject({ objectiveId: "o2", date: "2026-03-04", value: 64, notes: "ok" });
  });

  it("asks which objective for a partial match, then which value when the unit doesn't fit", () => {
    const rows = recs([["JM", "reading fluency", "2026-03-04", "45%", ""]]);
    const a1 = analyze(rows, ctx, {});
    expect(a1.questions.map((q) => q.kind)).toEqual(["objective"]);
    const a2 = analyze(rows, ctx, { [a1.questions[0].id]: "o2" });
    expect(a2.questions.map((q) => q.kind)).toEqual(["value"]);
    const a3 = analyze(rows, ctx, { [a1.questions[0].id]: "o2", [a2.questions[0].id]: "52" });
    expect(a3.questions).toEqual([]);
    expect(a3.ready[0].entry.value).toBe(52);
  });

  it("asks for a missing date, and lets the teacher skip rows", () => {
    const rows = recs([["JM", "o1", "", "7/10", ""], ["JM", "o1", "2026-03-05", "6/10", ""]]);
    const a1 = analyze(rows, ctx, {});
    expect(a1.questions).toMatchObject([{ kind: "date", row: 0 }]);
    expect(a1.ready).toHaveLength(1);
    expect(analyze(rows, ctx, { "date:0": "skip" }).skipped).toEqual([0]);
    expect(analyze(rows, ctx, { "date:0": "2026-03-01" }).ready).toHaveLength(2);
  });

  it("asks who a full name is, never keeps the name, and strips it from notes", () => {
    const rows = recs([["Jada Moore", "o1", "2026-03-04", "8/10", "Jada worked hard"]]);
    const a1 = analyze(rows, ctx, {});
    const q = a1.questions[0];
    expect(q).toMatchObject({ kind: "student", fromName: true, suggestion: "s1" });
    expect(JSON.stringify(q)).not.toMatch(/Jada|Moore/);
    expect(a1.namesConverted).toBe(1);
    const a2 = analyze(rows, ctx, { [q.id]: "s1" });
    expect(a2.ready[0].entry.notes).toBe("JM worked hard");
  });

  it("asks once which student a file is for when there is no student column", () => {
    const rows = toRecords([["o1", "2026-03-04", "8/10"], ["o1", "2026-03-05", "9/10"]], ["objective", "date", "value"]);
    const a = analyze(rows, ctx, {});
    expect(a.questions).toMatchObject([{ kind: "student", rows: [0, 1] }]);
  });
});

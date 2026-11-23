import { describe, expect, it } from "vitest";
import { goalView, trendOf } from "@/lib/stats";
import { suggestRating } from "@/lib/rating";
import { goalStatement } from "@/lib/statement";
import type { Entry, Goal, Objective, Student } from "@/lib/types";

const student: Student = { id: "s1", initials: "JM", grade: 3, iepStart: "2026-01-01", iepReview: "2027-01-01", caseManager: "Ms. R", sharedWith: [] };
const goal: Goal = { id: "g1", studentId: "s1", area: "Reading", description: "Will read fluently.", familyLanguage: "Reading smoothly." };
const wpm: Objective = { id: "o1", goalId: "g1", description: "Will read 70 words correct per minute.", method: "wpm", unit: "words correct per minute", baseline: 50, baselineDate: "2026-01-01", target: 90, targetDate: "2026-12-31", familyLanguage: "Reading about 70 words in a minute." };
const prompts: Objective = { ...wpm, id: "o2", description: "Will need fewer prompts.", familyLanguage: "", method: "frequency", unit: "prompts", baseline: 8, target: 2 };
const period = { start: "2026-06-01", end: "2026-07-31" };
const e = (objectiveId: string, date: string, value: number): Entry => ({ id: objectiveId + date, objectiveId, date, value, source: "Other", description: "", storedAt: "", notes: "" });
const series = (id: string, vals: number[]) => vals.map((v, i) => e(id, `2026-06-${String(1 + i * 7).padStart(2, "0")}`, v));

describe("trend", () => {
  it("follows the direction of the goal", () => {
    expect(trendOf(wpm, series("o1", [60, 64, 68, 72]))).toBe("improving");
    expect(trendOf(wpm, series("o1", [72, 68, 64, 60]))).toBe("declining");
    expect(trendOf(wpm, series("o1", [66, 66, 67, 66]))).toBe("steady");
    expect(trendOf(prompts, series("o2", [8, 7, 5, 4]))).toBe("improving");
    expect(trendOf(wpm, series("o1", [60, 64]))).toBe("unknown");
  });
});

describe("rating", () => {
  const view = (vals: number[]) => goalView(goal, [wpm], series("o1", vals), period, "2026-07-01");
  it("is suggested from status and trend", () => {
    expect(suggestRating(view([68, 70, 72, 74]), period)).toBe("sufficient");
    expect(suggestRating(view([40, 41, 40, 40]), period)).toBe("none");
    expect(suggestRating(view([40, 44, 48, 52]), period)).toBe("some"); // critically below but improving
    expect(suggestRating(view([80, 85, 90, 92]), period)).toBe("met");
    expect(suggestRating(goalView(goal, [wpm], [], period), period)).toBe("not_introduced");
    expect(suggestRating(view([60]), period)).toBe("not_enough_data");
  });
});

describe("statement", () => {
  const entries = [...series("o1", [62, 64, 66, 69]), ...series("o2", [7, 6, 5, 4])];
  const v = goalView(goal, [wpm, prompts], entries, period, "2026-07-01");
  it("family version: plain words, family-friendly names, trend and status for each objective", () => {
    const s = goalStatement(student, v, period, { version: "family", periodName: "Quarter 4" });
    expect(s).toContain("Reading about 70 words in a minute: JM was checked 4 times during Quarter 4.");
    expect(s).toContain("The most recent result was 69 words correct per minute, better than 50 words correct per minute at the start.");
    expect(s).toContain("Results are getting better.");
    expect(s).toMatch(/Will need fewer prompts: .*Results are getting better\./);
    expect(s.split("\n\n").at(-1)).toMatch(/^Overall: JM /);
    expect(s).not.toMatch(/data point|Objective 1/);
  });
  it("teacher version: numbers, trend, status and rating", () => {
    const s = goalStatement(student, v, period, { version: "teacher", periodName: "Quarter 4" });
    expect(s).toMatch(/^Objective 1 — Will read 70 words correct per minute: 4 data points \(Jun 1, 2026 – Jun 22, 2026\); range 62–69 words correct per minute; average 65\.3 words correct per minute;/);
    expect(s).toContain("Trend: improving.");
    expect(s).toMatch(/Progress rating: .+\. Goal status: /);
  });
});

describe("Spanish", async () => {
  const { default: es } = await import("@/i18n/es");
  const goalEs = { ...goal, familyLanguageEs: "Leer con fluidez." };
  const wpmEs = { ...wpm, familyLanguageEs: "Leer unas 70 palabras en un minuto.", unitEs: "palabras correctas por minuto" };
  const entries = series("o1", [62, 64, 66, 69]);
  it("builds the family statement from Spanish templates with the teacher's Spanish text", () => {
    const v = goalView(goalEs, [wpmEs], entries, period, "2026-07-01");
    const s = goalStatement(student, v, period, { version: "family", periodName: es.periodName("Quarter 4"), strings: es });
    expect(s).toContain("Leer unas 70 palabras en un minuto: Se evaluó a JM 4 veces durante el Período 4.");
    expect(s).toContain("El resultado más reciente fue 69 palabras correctas por minuto, mejor que 50 palabras correctas por minuto al inicio.");
    expect(s).toContain("Los resultados están mejorando.");
    expect(s.split("\n\n").at(-1)).toMatch(/^En general: JM /);
  });
  it("falls back to the English wording when no Spanish text was added", () => {
    const v = goalView(goal, [wpm], entries, period, "2026-07-01");
    expect(goalStatement(student, v, period, { version: "family", periodName: "Período 4", strings: es })).toContain("Reading about 70 words in a minute: Se evaluó a JM");
  });
  it("translates fixed labels and dates", () => {
    expect(es.ratings.sufficient).toBe("Progreso suficiente para alcanzar la meta al final del IEP");
    expect(es.date("2026-10-28")).toBe("28 de octubre de 2026");
    expect(es.area("Math")).toBe("Matemáticas");
  });
});

describe("Spanish names and periods", async () => {
  const { default: es } = await import("@/i18n/es");
  it("translates titles and the custom period name", () => {
    expect(es.personName("Ms. Rivera")).toBe("Sra. Rivera");
    expect(es.personName("Mr Lee")).toBe("Sr. Lee");
    expect(es.personName("Dr. Kim")).toBe("Dr. Kim");
    expect(es.periodName("Custom period")).toBe("Período personalizado");
    expect(es.periodName("Quarter 2")).toBe("Período 2");
  });
});

describe("saved Spanish statements", async () => {
  const { withSpanishWording } = await import("@/lib/reports");
  it("swaps English objective wording and units for the Spanish ones, keeping other edits", () => {
    const o = { ...wpm, familyLanguage: "Reading about 70 words in a minute.", familyLanguageEs: "Leer unas 70 palabras en un minuto.", unitEs: "palabras correctas por minuto" };
    const saved = "Reading about 70 words in a minute: Se evaluó a JM 4 veces. El resultado fue 69 words correct per minute. ¡Muy bien!";
    expect(withSpanishWording(saved, [o], "family")).toBe("Leer unas 70 palabras en un minuto: Se evaluó a JM 4 veces. El resultado fue 69 palabras correctas por minuto. ¡Muy bien!");
  });
});

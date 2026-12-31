import { describe, expect, it } from "vitest";
import { initialsFrom, migrateMethod, migrateV1, migrateV2 } from "@/lib/migrate";
import { describeMigration } from "@/lib/store";

const v1 = {
  students: [{ id: "s1", name: "Sam P.", grade: 3, iepStart: "2026-08-01", iepReview: "2027-08-01", caseManager: "Ms. R", sharedWith: [] }],
  goals: [
    { id: "g1", studentId: "s1", area: "Math", description: "Two-step problems", method: "percentage", baseline: 40, baselineDate: "2026-08-01", target: 80, targetDate: "2027-06-01", plainLanguage: "Story problems" },
    { id: "g2", studentId: "s1", area: "Communication", description: "Peer talk", method: "observation", baseline: null, baselineDate: "2026-08-01", target: null, targetDate: "2027-06-01" },
  ],
  entries: [
    { id: "e1", goalId: "g1", date: "2026-09-01", value: 50, correct: 5, total: 10, source: "Work sample", notes: "" },
    { id: "e2", goalId: "g1", date: "2026-09-08", value: 60, correct: 6, total: 10, source: "Work sample", notes: "good" },
    { id: "e3", goalId: "g2", date: "2026-09-02", value: null, text: "Asked a peer to play", source: "Teacher observation", notes: "" },
  ],
  reports: [],
};

describe("migration", () => {
  it("makes two-letter initials from names", () => {
    expect(initialsFrom("Sam P.")).toBe("SP");
    expect(initialsFrom("jm")).toBe("JM");
    expect(initialsFrom("Sam")).toBe("SA");
  });

  it("maps old measurement types", () => {
    expect(migrateMethod("percentage", "", [{ total: 10 }])).toBe("trials");
    expect(migrateMethod("percentage", "", [{}])).toBe("accuracy");
    expect(migrateMethod("count", "words correct per minute", [])).toBe("wpm");
    expect(migrateMethod("rating", "", [])).toBe("rubric");
  });

  it("v1: moves goal-level evidence into a default objective and loses nothing", () => {
    const m = migrateV1(v1);
    expect(m.movedFromGoals).toBe(3);
    expect(m.observationsConverted).toBe(1);
    expect(m.students[0].initials).toBe("SP");
    expect(m.objectives.map((o) => [o.goalId, o.method])).toEqual([["g1", "trials"], ["g2", "frequency"]]);
    expect(m.entries.filter((e) => e.objectiveId === "g1o1").map((e) => e.value)).toEqual([50, 60]);
    expect(m.entries.find((e) => e.id === "e3")?.notes).toContain("Asked a peer to play");
    expect(m.goals[0].familyLanguage).toBe("Story problems");
    expect(describeMigration(m)).toMatch(/moved 3 evidence records/);
  });

  it("v2: keeps the hierarchy and converts types", () => {
    const m = migrateV2({
      students: [{ id: "s1", initials: "JM", grade: 3 }],
      goals: [{ id: "g1", studentId: "s1", area: "Reading", description: "Read" }],
      objectives: [{ id: "o1", goalId: "g1", description: "Fluency", method: "count", unit: "words correct per minute", baseline: 52, baselineDate: "2026-08-01", target: 70, targetDate: "2027-06-01" }],
      entries: [{ id: "e1", objectiveId: "o1", date: "2026-09-01", value: 55, source: "Other", description: "Probe", storedAt: "", notes: "" }],
    });
    expect(m.movedFromGoals).toBe(0);
    expect(m.objectives[0]).toMatchObject({ method: "wpm", unit: "words correct per minute" });
    expect(m.entries[0]).toMatchObject({ objectiveId: "o1", value: 55 });
  });
});

describe("renamed goal areas", () => {
  it("moves saved 'Social skills' goals to 'Social-emotional skills'", async () => {
    const { useStore } = await import("@/lib/store");
    const persist = useStore.persist.getOptions();
    const old = { goals: [{ id: "g1", studentId: "s1", area: "Social skills", description: "" }, { id: "g2", studentId: "s1", area: "Math", description: "" }], periods: [] };
    const st = (await persist.migrate!(old, 4)) as { goals: { area: string }[] };
    expect(st.goals.map((g) => g.area)).toEqual(["Social-emotional skills", "Math"]);
  });
});

describe("Spanish wording for saved demo data", () => {
  it("adds the demo's Spanish wording and units, and leaves the teacher's own text alone", async () => {
    const { useStore } = await import("@/lib/store");
    const migrate = useStore.persist.getOptions().migrate!;
    const old = {
      periods: [],
      goals: [
        { id: "g1", studentId: "s1", area: "Reading", description: "", familyLanguage: "Reading smoothly and understanding what was read." },
        { id: "g2", studentId: "s1", area: "Math", description: "My own goal", familyLanguage: "My own words" },
      ],
      objectives: [
        { id: "o1", goalId: "g2", description: "", method: "frequency", unit: "prompts per 30-minute block", baseline: 8, baselineDate: "", target: 2, targetDate: "", familyLanguage: "Needing fewer reminders from adults." },
      ],
    };
    const st = (await migrate(old, 5)) as { goals: { familyLanguageEs?: string }[]; objectives: { familyLanguageEs?: string; unitEs?: string }[] };
    expect(st.goals.map((g) => g.familyLanguageEs)).toEqual(["Leer con fluidez y entender lo que lee.", undefined]);
    expect(st.objectives[0]).toMatchObject({ familyLanguageEs: "Necesitar menos recordatorios de los adultos.", unitEs: "recordatorios por bloque de 30 minutos" });
  });
});

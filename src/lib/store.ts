import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Entry, Goal, Objective, Report, ReportingPeriod, Role, Student } from "./types";
import { buildSeed, type SeedData } from "./seed";
import { defaultPeriods, isOldTrimesterDefault, periodForDate } from "./dates";
import { migrateV1, migrateV2, type Migrated } from "./migrate";

export interface DataDialogState {
  open: boolean;
  studentId?: string;
  goalId?: string;
  objectiveId?: string;
  entryId?: string;
}

type Snapshot = SeedData & { currentPeriodId: string; role: Role };

interface State extends SeedData {
  role: Role;
  currentPeriodId: string;
  tourDone: boolean;
  tourOpen: boolean;
  tourStep: number;
  tourSnapshot: Snapshot | null;
  /** What the last upgrade of saved data did, shown in Settings. */
  migrationNote: string;
  dataDialog: DataDialogState;
  unavailable: boolean;
  /** Optional second line for the "not available" message */
  unavailableHint: string;
  setUnavailable: (o: boolean, hint?: string) => void;
  setRole: (r: Role) => void;
  setCurrentPeriod: (id: string) => void;
  startTour: () => void;
  setTourStep: (i: number) => void;
  endTour: () => void;
  restoreTourSnapshot: () => void;
  openData: (d?: Omit<DataDialogState, "open">) => void;
  closeData: () => void;
  addStudent: (s: Omit<Student, "id">) => string;
  updateStudent: (id: string, s: Partial<Student>) => void;
  saveGoal: (g: Omit<Goal, "id"> & { id?: string }) => string;
  deleteGoal: (id: string) => void;
  saveObjective: (o: Omit<Objective, "id"> & { id?: string }) => string;
  deleteObjective: (id: string) => void;
  saveEntry: (e: Omit<Entry, "id"> & { id?: string }) => string;
  deleteEntry: (id: string) => void;
  saveReport: (r: Report) => void;
  deleteReport: (id: string) => void;
  savePeriod: (p: Omit<ReportingPeriod, "id"> & { id?: string }) => void;
  deletePeriod: (id: string) => void;
  resetDemo: () => void;
}

const STORAGE_KEY = "progresspath-v3";
const STORE_VERSION = 6;

/** Goal areas that were renamed: old name → new name. */
const RENAMED_AREAS: Record<string, string> = { "Social skills": "Social-emotional skills" };
const LEGACY_KEYS = { v2: "progresspath-demo-v2", v1: "goalpost-demo-v1" };

export function describeMigration(m: Pick<Migrated, "movedFromGoals" | "observationsConverted">): string {
  const parts: string[] = [];
  if (m.movedFromGoals) parts.push(`moved ${m.movedFromGoals} evidence ${m.movedFromGoals === 1 ? "record" : "records"} from goals into a default objective for each goal`);
  if (m.observationsConverted) parts.push(`turned ${m.observationsConverted} text-only observation ${m.observationsConverted === 1 ? "note" : "notes"} into frequency counts (the text is kept in Notes)`);
  return parts.length ? `Your saved data was updated: ${parts.join("; ")}.` : "Your saved data was updated to the new format. No records needed moving.";
}

/**
 * Copies data saved by an earlier version into the current format, once, before the store
 * loads. The old copy is left in place as a backup. Returns a note when something was upgraded.
 */
export function upgradeSavedData(): string | null {
  try {
    if (localStorage.getItem(STORAGE_KEY)) return null;
    const v2 = localStorage.getItem(LEGACY_KEYS.v2);
    const raw = v2 ?? localStorage.getItem(LEGACY_KEYS.v1);
    if (!raw) return null;
    const old = JSON.parse(raw).state ?? {};
    // A tour in progress holds the teacher's own data in its snapshot.
    const src = old.tourSnapshot ?? old;
    const m = v2 ? migrateV2(src) : migrateV1(src);
    const base = fresh();
    const periods = m.periods?.length ? m.periods : base.periods;
    const note = describeMigration(m);
    const state = withDemoSpanish(withRenamedAreas(withQuarters({
      students: m.students, goals: m.goals, objectives: m.objectives, entries: m.entries, reports: m.reports, periods,
      currentPeriodId: periods.some((p) => p.id === src.currentPeriodId) ? src.currentPeriodId : (periodForDate(periods)?.id ?? ""),
      role: src.role ?? old.role ?? "case_manager", tourDone: !!old.tourDone, tourSnapshot: null as Snapshot | null, migrationNote: note,
    })));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: STORE_VERSION }));
    return note;
  } catch {
    return null;
  }
}

export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function fresh() {
  return buildSeed();
}

/** Saved goals in a renamed area move to the new name. */
function withRenamedAreas<T extends { goals: Goal[] }>(st: T): T {
  return { ...st, goals: st.goals.map((g) => (RENAMED_AREAS[g.area] ? { ...g, area: RENAMED_AREAS[g.area] } : g)) };
}

/**
 * Demo goals and objectives saved before the demo had Spanish wording get it now. Matched on the
 * English family-friendly wording and unit, so the teacher's own text is never changed.
 */
function withDemoSpanish<T extends { goals: Goal[]; objectives: Objective[] }>(st: T): T {
  const demo = buildSeed();
  const text = new Map<string, string>();
  const units = new Map<string, string>();
  for (const x of [...demo.goals, ...demo.objectives]) if (x.familyLanguage && x.familyLanguageEs) text.set(x.familyLanguage, x.familyLanguageEs);
  for (const o of demo.objectives) if (o.unitEs) units.set(o.unit, o.unitEs);
  return {
    ...st,
    goals: st.goals.map((g) => (!g.familyLanguageEs && g.familyLanguage && text.has(g.familyLanguage) ? { ...g, familyLanguageEs: text.get(g.familyLanguage) } : g)),
    objectives: st.objectives.map((o) => ({
      ...o,
      ...(!o.familyLanguageEs && o.familyLanguage && text.has(o.familyLanguage) ? { familyLanguageEs: text.get(o.familyLanguage) } : {}),
      ...(!o.unitEs && units.has(o.unit) ? { unitEs: units.get(o.unit) } : {}),
    })),
  };
}

/** Saved periods that are still the old built-in trimesters become the default quarters. */
function withQuarters<T extends { periods: ReportingPeriod[]; currentPeriodId: string }>(st: T): T {
  if (!isOldTrimesterDefault(st.periods)) return st;
  const periods = defaultPeriods();
  return { ...st, periods, currentPeriodId: periodForDate(periods)?.id ?? periods[0].id };
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...fresh(),
      role: "case_manager",
      tourDone: false,
      tourOpen: false,
      tourStep: 0,
      tourSnapshot: null,
      migrationNote: "",
      dataDialog: { open: false },
      unavailable: false,
      unavailableHint: "",
      setUnavailable: (unavailable, hint = "") => set(unavailable ? { unavailable, unavailableHint: hint } : { unavailable }),
      setRole: (role) => set({ role }),
      setCurrentPeriod: (currentPeriodId) => set({ currentPeriodId }),
      startTour: () => {
        const s = get();
        const snap: Snapshot = s.tourSnapshot ?? {
          students: s.students, goals: s.goals, objectives: s.objectives, entries: s.entries,
          reports: s.reports, periods: s.periods, currentPeriodId: s.currentPeriodId, role: s.role,
        };
        // The tour always uses the original sample caseload, then restores the teacher's data.
        set({ ...fresh(), role: "case_manager", tourSnapshot: snap, tourOpen: true, tourStep: 0, dataDialog: { open: false } });
      },
      setTourStep: (tourStep) => set({ tourStep }),
      endTour: () => {
        get().restoreTourSnapshot();
        set({ tourOpen: false, tourDone: true, tourStep: 0 });
      },
      restoreTourSnapshot: () => {
        const snap = get().tourSnapshot;
        if (snap) set({ ...snap, tourSnapshot: null });
      },
      openData: (d) => set({ dataDialog: { open: true, ...d } }),
      closeData: () => set({ dataDialog: { open: false } }),
      addStudent: (s) => {
        const id = uid("s");
        set((st) => ({ students: [...st.students, { ...s, id }] }));
        return id;
      },
      updateStudent: (id, s) => set((st) => ({ students: st.students.map((x) => (x.id === id ? { ...x, ...s } : x)) })),
      saveGoal: (g) => {
        const id = g.id ?? uid("g");
        set((st) => ({ goals: g.id ? st.goals.map((x) => (x.id === id ? { ...x, ...g, id } : x)) : [...st.goals, { ...g, id }] }));
        return id;
      },
      deleteGoal: (id) =>
        set((st) => {
          const oids = st.objectives.filter((o) => o.goalId === id).map((o) => o.id);
          return {
            goals: st.goals.filter((g) => g.id !== id),
            objectives: st.objectives.filter((o) => o.goalId !== id),
            entries: st.entries.filter((e) => !oids.includes(e.objectiveId)),
          };
        }),
      saveObjective: (o) => {
        const id = o.id ?? uid("o");
        set((st) => ({ objectives: o.id ? st.objectives.map((x) => (x.id === id ? { ...x, ...o, id } : x)) : [...st.objectives, { ...o, id }] }));
        return id;
      },
      deleteObjective: (id) =>
        set((st) => ({ objectives: st.objectives.filter((o) => o.id !== id), entries: st.entries.filter((e) => e.objectiveId !== id) })),
      saveEntry: (e) => {
        const id = e.id ?? uid("e");
        set((st) => ({ entries: e.id ? st.entries.map((x) => (x.id === id ? { ...e, id } : x)) : [...st.entries, { ...e, id }] }));
        return id;
      },
      deleteEntry: (id) => set((st) => ({ entries: st.entries.filter((e) => e.id !== id) })),
      saveReport: (r) =>
        set((st) => ({ reports: st.reports.some((x) => x.id === r.id) ? st.reports.map((x) => (x.id === r.id ? r : x)) : [...st.reports, r] })),
      deleteReport: (id) => set((st) => ({ reports: st.reports.filter((r) => r.id !== id) })),
      savePeriod: (p) =>
        set((st) => ({
          periods: p.id ? st.periods.map((x) => (x.id === p.id ? { ...x, ...p, id: p.id! } : x)) : [...st.periods, { ...p, id: uid("p") }],
        })),
      deletePeriod: (id) =>
        set((st) => {
          const periods = st.periods.filter((p) => p.id !== id);
          return { periods, currentPeriodId: st.currentPeriodId === id ? (periodForDate(periods)?.id ?? "") : st.currentPeriodId };
        }),
      resetDemo: () => set({ ...fresh(), role: "case_manager" }),
    }),
    {
      name: STORAGE_KEY,
      version: STORE_VERSION,
      // v4: built-in trimesters became quarters.
      // v5: "Social skills" became "Social-emotional skills".
      migrate: (persisted, version) => {
        let st = persisted as State;
        if (version < 4 && st?.periods) st = withQuarters(st);
        if (version < 5 && st?.goals) st = withRenamedAreas(st);
        // v6: demo goals and objectives get their Spanish wording.
        if (version < 6 && st?.goals && st?.objectives) st = withDemoSpanish(st);
        if (st?.tourSnapshot?.goals) st = { ...st, tourSnapshot: withDemoSpanish(withRenamedAreas(st.tourSnapshot)) };
        return st;
      },
      skipHydration: true,
      partialize: (s) => ({
        students: s.students, goals: s.goals, objectives: s.objectives, entries: s.entries, reports: s.reports,
        periods: s.periods, currentPeriodId: s.currentPeriodId, role: s.role, tourDone: s.tourDone, tourSnapshot: s.tourSnapshot, migrationNote: s.migrationNote,
      }),
    },
  ),
);

export function visibleStudents(students: Student[], role: Role) {
  return role === "case_manager" ? students : students.filter((s) => s.sharedWith.includes(role));
}

/** The reporting period used for status calculations. */
export function useCurrentPeriod(): ReportingPeriod {
  const periods = useStore((s) => s.periods);
  const id = useStore((s) => s.currentPeriodId);
  return periods.find((p) => p.id === id) ?? periods[0] ?? { id: "", name: "All dates", start: "1900-01-01", end: "2999-12-31" };
}

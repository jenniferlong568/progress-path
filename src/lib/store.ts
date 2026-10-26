import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Entry, Goal, Objective, Report, ReportingPeriod, Role, Student } from "./types";
import { buildSeed, type SeedData } from "./seed";
import { periodForDate } from "./dates";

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
  dataDialog: DataDialogState;
  unavailable: boolean;
  setUnavailable: (o: boolean) => void;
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

export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function fresh() {
  const seed = buildSeed();
  return { ...seed, currentPeriodId: periodForDate(seed.periods)?.id ?? "" };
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
      dataDialog: { open: false },
      unavailable: false,
      setUnavailable: (unavailable) => set({ unavailable }),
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
      name: "progresspath-demo-v2",
      skipHydration: true,
      partialize: (s) => ({
        students: s.students, goals: s.goals, objectives: s.objectives, entries: s.entries, reports: s.reports,
        periods: s.periods, currentPeriodId: s.currentPeriodId, role: s.role, tourDone: s.tourDone, tourSnapshot: s.tourSnapshot,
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

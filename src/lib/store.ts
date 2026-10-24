import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Entry, Goal, Report, Role, Student } from "./types";
import { buildSeed } from "./seed";

export interface DataDialogState {
  open: boolean;
  studentId?: string;
  goalId?: string;
  entryId?: string;
}

interface State {
  students: Student[];
  goals: Goal[];
  entries: Entry[];
  reports: Report[];
  role: Role;
  tourDone: boolean;
  tourOpen: boolean;
  dataDialog: DataDialogState;
  setRole: (r: Role) => void;
  setTour: (open: boolean, done?: boolean) => void;
  openData: (d?: Omit<DataDialogState, "open">) => void;
  closeData: () => void;
  addStudent: (s: Omit<Student, "id">) => string;
  updateStudent: (id: string, s: Partial<Student>) => void;
  saveGoal: (g: Omit<Goal, "id"> & { id?: string }) => string;
  deleteGoal: (id: string) => void;
  saveEntry: (e: Omit<Entry, "id"> & { id?: string }) => string;
  addEntries: (e: Omit<Entry, "id">[]) => void;
  deleteEntry: (id: string) => void;
  saveReport: (r: Report) => void;
  deleteReport: (id: string) => void;
  resetDemo: () => void;
}

export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const useStore = create<State>()(
  persist(
    (set) => ({
      ...buildSeed(),
      role: "case_manager",
      tourDone: false,
      tourOpen: false,
      dataDialog: { open: false },
      setRole: (role) => set({ role }),
      setTour: (tourOpen, done) => set((s) => ({ tourOpen, tourDone: done ?? s.tourDone })),
      openData: (d) => set({ dataDialog: { open: true, ...d } }),
      closeData: () => set({ dataDialog: { open: false } }),
      addStudent: (s) => {
        const id = uid("s");
        set((st) => ({ students: [...st.students, { ...s, id }] }));
        return id;
      },
      updateStudent: (id, s) =>
        set((st) => ({ students: st.students.map((x) => (x.id === id ? { ...x, ...s } : x)) })),
      saveGoal: (g) => {
        const id = g.id ?? uid("g");
        set((st) => ({
          goals: g.id ? st.goals.map((x) => (x.id === id ? { ...x, ...g, id } : x)) : [...st.goals, { ...g, id }],
        }));
        return id;
      },
      deleteGoal: (id) =>
        set((st) => ({ goals: st.goals.filter((g) => g.id !== id), entries: st.entries.filter((e) => e.goalId !== id) })),
      saveEntry: (e) => {
        const id = e.id ?? uid("e");
        set((st) => ({
          entries: e.id ? st.entries.map((x) => (x.id === id ? { ...e, id } : x)) : [...st.entries, { ...e, id }],
        }));
        return id;
      },
      addEntries: (es) => set((st) => ({ entries: [...st.entries, ...es.map((e) => ({ ...e, id: uid("e") }))] })),
      deleteEntry: (id) => set((st) => ({ entries: st.entries.filter((e) => e.id !== id) })),
      saveReport: (r) =>
        set((st) => ({
          reports: st.reports.some((x) => x.id === r.id)
            ? st.reports.map((x) => (x.id === r.id ? r : x))
            : [...st.reports, r],
        })),
      deleteReport: (id) => set((st) => ({ reports: st.reports.filter((r) => r.id !== id) })),
      resetDemo: () => set({ ...buildSeed(), role: "case_manager" }),
    }),
    {
      name: "goalpost-demo-v1",
      skipHydration: true,
      partialize: (s) => ({
        students: s.students,
        goals: s.goals,
        entries: s.entries,
        reports: s.reports,
        role: s.role,
        tourDone: s.tourDone,
      }),
    },
  ),
);

/** Students visible to the current role. */
export function visibleStudents(students: Student[], role: Role) {
  return role === "case_manager" ? students : students.filter((s) => s.sharedWith.includes(role));
}

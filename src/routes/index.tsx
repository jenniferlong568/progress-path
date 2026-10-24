import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { LayoutGrid, List, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useStore, visibleStudents } from "@/lib/store";
import { goalStatus, sortByDate } from "@/lib/stats";
import { fmtDate, todayISO, addDaysISO } from "@/lib/dates";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/Field";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Caseload — GoalPost" },
      { name: "description", content: "See every student on your IEP caseload, goal statuses and latest data at a glance." },
      { property: "og:title", content: "Caseload — GoalPost" },
      { property: "og:description", content: "See every student on your IEP caseload, goal statuses and latest data at a glance." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const students = useStore((s) => s.students);
  const goals = useStore((s) => s.goals);
  const entries = useStore((s) => s.entries);
  const role = useStore((s) => s.role);
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();

  const rows = useMemo(() => {
    return visibleStudents(students, role)
      .filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()))
      .filter((s) => grade === "all" || String(s.grade) === grade)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((s) => {
        const sg = goals.filter((g) => g.studentId === s.id);
        const se = entries.filter((e) => sg.some((g) => g.id === e.goalId));
        const last = sortByDate(se).at(-1);
        return {
          s,
          goals: sg.map((g) => ({ g, status: goalStatus(g, entries.filter((e) => e.goalId === g.id)) })),
          last: last?.date,
        };
      });
  }, [students, goals, entries, q, grade, role]);

  const grades = [...new Set(visibleStudents(students, role).map((s) => s.grade))].sort((a, b) => a - b);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Caseload</h1>
          <p className="mt-1 text-muted-foreground">
            {rows.length} {rows.length === 1 ? "student" : "students"}
            {role !== "case_manager" && " shared with you"}
          </p>
        </div>
        {role === "case_manager" && (
          <Button size="lg" onClick={() => setAdding(true)}>
            <UserPlus className="size-5" aria-hidden="true" /> Add student
          </Button>
        )}
      </div>

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="relative min-w-60 flex-1">
          <label htmlFor="search" className="sr-only">Search students by name</label>
          <Search className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input id="search" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} className="h-11 bg-card pl-10 text-base" />
        </div>
        <div className="w-44">
          <label htmlFor="grade" className="sr-only">Filter by grade</label>
          <NativeSelect id="grade" value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="all">All grades</option>
            {grades.map((g) => (
              <option key={g} value={g}>Grade {g}</option>
            ))}
          </NativeSelect>
        </div>
        <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as "grid" | "list")} aria-label="Layout" variant="outline">
          <ToggleGroupItem value="grid" aria-label="Card view" className="h-11 px-3"><LayoutGrid className="size-5" /></ToggleGroupItem>
          <ToggleGroupItem value="list" aria-label="Table view" className="h-11 px-3"><List className="size-5" /></ToggleGroupItem>
        </ToggleGroup>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">No students match your search.</p>
      ) : view === "grid" ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ s, goals, last }) => (
            <li key={s.id}>
              <Link
                to="/student/$studentId"
                params={{ studentId: s.id }}
                className="block h-full rounded-2xl border bg-card p-5 shadow-sm transition hover:border-primary/50 hover:shadow-md"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-xl font-semibold">{s.name}</h2>
                  <span className="text-sm text-muted-foreground">Grade {s.grade}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {goals.length} active {goals.length === 1 ? "goal" : "goals"} · Last data: {last ? fmtDate(last) : "none yet"}
                </p>
                <ul className="mt-4 space-y-2" aria-label="Goal statuses">
                  {goals.map(({ g, status }) => (
                    <li key={g.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{g.area}</span>
                      <StatusBadge status={status} />
                    </li>
                  ))}
                  {goals.length === 0 && <li className="text-sm text-muted-foreground">No goals yet</li>}
                </ul>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full text-left">
            <caption className="sr-only">Caseload students</caption>
            <thead className="border-b bg-muted/50 text-sm">
              <tr>
                <th scope="col" className="p-3">Student</th>
                <th scope="col" className="p-3">Grade</th>
                <th scope="col" className="p-3">Goals</th>
                <th scope="col" className="p-3">Last data</th>
                <th scope="col" className="p-3">Status by goal</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, goals, last }) => (
                <tr key={s.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="p-3 font-medium">
                    <Link to="/student/$studentId" params={{ studentId: s.id }} className="text-primary underline-offset-4 hover:underline">{s.name}</Link>
                  </td>
                  <td className="p-3">{s.grade}</td>
                  <td className="p-3">{goals.length}</td>
                  <td className="p-3">{last ? fmtDate(last) : "—"}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {goals.map(({ g, status }) => (
                        <span key={g.id} className="inline-flex items-center gap-1 text-sm">
                          {g.area}: <StatusBadge status={status} />
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AddStudentDialog
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(id) => navigate({ to: "/student/$studentId", params: { studentId: id } })}
      />
    </div>
  );
}

function AddStudentDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const addStudent = useStore((s) => s.addStudent);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("3");
  const [start, setStart] = useState(todayISO());
  const [review, setReview] = useState(addDaysISO(todayISO(), 365));
  const [err, setErr] = useState<Record<string, string>>({});

  function submit() {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Enter the student's name.";
    if (!start) e.start = "Enter the IEP start date.";
    if (!review) e.review = "Enter the IEP review date.";
    else if (start && review <= start) e.review = "Review date must be after the start date.";
    setErr(e);
    if (Object.keys(e).length) return;
    const id = addStudent({ name: name.trim(), grade: Number(grade), iepStart: start, iepReview: review, caseManager: "Ms. Rivera", sharedWith: [] });
    toast.success(`${name.trim()} added to your caseload`);
    setName("");
    onClose();
    onCreated(id);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl">Add student</DialogTitle>
          <DialogDescription>Use first name and last initial. You can add goals next.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field id="st-name" label="Name *" error={err.name}>
            <Input id="st-name" className="h-11 text-base" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!err.name} placeholder="e.g. Sam P." />
          </Field>
          <Field id="st-grade" label="Grade *">
            <NativeSelect id="st-grade" value={grade} onChange={(e) => setGrade(e.target.value)}>
              {["K", 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                <option key={g} value={g === "K" ? 0 : g}>{g === "K" ? "Kindergarten" : `Grade ${g}`}</option>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="st-start" label="IEP start date *" error={err.start}>
              <Input id="st-start" type="date" className="h-11 text-base" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field id="st-review" label="IEP review date *" error={err.review}>
              <Input id="st-review" type="date" className="h-11 text-base" value={review} onChange={(e) => setReview(e.target.value)} aria-invalid={!!err.review} />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Add student</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

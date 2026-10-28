import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { LayoutGrid, List, Search, UserPlus } from "lucide-react";
import { useCurrentPeriod, useStore, visibleStudents } from "@/lib/store";
import { explainGoal, goalView, sortByDate } from "@/lib/stats";
import { fmtDate } from "@/lib/dates";
import { AtAGlance, StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/Field";
import { StudentForm } from "@/components/StudentForm";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Caseload — Progress Path" },
      { name: "description", content: "See every student on your IEP caseload, goal statuses and latest evidence at a glance." },
      { property: "og:title", content: "Caseload — Progress Path" },
      { property: "og:description", content: "See every student on your IEP caseload, goal statuses and latest evidence at a glance." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const students = useStore((s) => s.students);
  const goals = useStore((s) => s.goals);
  const objectives = useStore((s) => s.objectives);
  const entries = useStore((s) => s.entries);
  const periods = useStore((s) => s.periods);
  const setCurrentPeriod = useStore((s) => s.setCurrentPeriod);
  const role = useStore((s) => s.role);
  const period = useCurrentPeriod();
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();

  const rows = useMemo(() => {
    return visibleStudents(students, role)
      .filter((s) => s.initials.toLowerCase().includes(q.trim().toLowerCase()))
      .filter((s) => grade === "all" || String(s.grade) === grade)
      .sort((a, b) => a.initials.localeCompare(b.initials))
      .map((s) => {
        const sg = goals.filter((g) => g.studentId === s.id);
        const oids = new Set(objectives.filter((o) => sg.some((g) => g.id === o.goalId)).map((o) => o.id));
        const last = sortByDate(entries.filter((e) => oids.has(e.objectiveId))).at(-1);
        return { s, goals: sg.map((g) => goalView(g, objectives, entries, period)), last: last?.date };
      });
  }, [students, goals, objectives, entries, q, grade, role, period]);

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
          <Button size="lg" onClick={() => setAdding(true)} data-tour="add-student">
            <UserPlus className="size-5" aria-hidden="true" /> Add student
          </Button>
        )}
      </div>

      <div data-tour="status-legend" className="mb-6 space-y-3">
        <div className="w-72">
          <label htmlFor="period" className="mb-1 block text-sm font-medium">Reporting period (used for statuses)</label>
          <NativeSelect id="period" value={period.id} onChange={(e) => setCurrentPeriod(e.target.value)}>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({fmtDate(p.start)} – {fmtDate(p.end)})</option>
            ))}
          </NativeSelect>
        </div>
        <AtAGlance statuses={rows.flatMap((r) => r.goals.map((g) => g.status))} noun="goal" periodName={period.name} />
      </div>

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="relative min-w-60 flex-1">
          <label htmlFor="search" className="sr-only">Search students by initials</label>
          <Search className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input id="search" placeholder="Search by initials" value={q} onChange={(e) => setQ(e.target.value)} className="h-11 bg-card pl-10 text-base" />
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
              <article
                data-tour={`student-${s.id}`}
                className="relative h-full rounded-2xl border bg-card p-5 shadow-sm transition hover:border-primary/50 hover:shadow-md"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-xl font-semibold">
                    {/* The link covers the whole card; status info buttons sit above it. */}
                    <Link to="/student/$studentId" params={{ studentId: s.id }} className="after:absolute after:inset-0 after:rounded-2xl">
                      {s.initials}
                    </Link>
                  </h2>
                  <span className="text-sm text-muted-foreground">Grade {s.grade}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {goals.length} active {goals.length === 1 ? "goal" : "goals"} · Last evidence: {last ? fmtDate(last) : "none yet"}
                </p>
                <ul className="mt-4 space-y-2" aria-label="Goal statuses">
                  {goals.map((v) => (
                    <li key={v.goal.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{v.goal.area}</span>
                      <StatusBadge status={v.status} explain={explainGoal(v)} />
                    </li>
                  ))}
                  {goals.length === 0 && <li className="text-sm text-muted-foreground">No goals yet</li>}
                </ul>
              </article>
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
                <th scope="col" className="p-3">Last evidence</th>
                <th scope="col" className="p-3">Status by goal</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, goals, last }) => (
                <tr key={s.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="p-3 font-medium">
                    <Link to="/student/$studentId" params={{ studentId: s.id }} className="text-primary underline-offset-4 hover:underline">{s.initials}</Link>
                  </td>
                  <td className="p-3">{s.grade}</td>
                  <td className="p-3">{goals.length}</td>
                  <td className="p-3">{last ? fmtDate(last) : "—"}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {goals.map((v) => (
                        <span key={v.goal.id} className="inline-flex items-center gap-1 text-sm">
                          {v.goal.area}: <StatusBadge status={v.status} explain={explainGoal(v)} />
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

      <StudentForm
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(id) => navigate({ to: "/student/$studentId", params: { studentId: id } })}
      />
    </div>
  );
}

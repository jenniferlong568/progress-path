import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Pencil, Plus, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtDate } from "@/lib/dates";
import { downloadFile, formatNumber, goalStatus, sortByDate, toCSV } from "@/lib/stats";
import { METHOD_LABELS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Crumbs } from "@/components/Crumbs";
import { GoalChart } from "@/components/GoalChart";
import { EntryTable, ObservationTimeline } from "@/components/EntryList";
import { StatusBadge } from "@/components/StatusBadge";
import { GoalForm } from "@/components/GoalForm";

export const Route = createFileRoute("/goal/$goalId")({
  head: () => ({
    meta: [
      { title: "Goal progress — GoalPost" },
      { name: "description", content: "Graph and tracking table for one IEP goal." },
      { property: "og:title", content: "Goal progress — GoalPost" },
      { property: "og:description", content: "Graph and tracking table for one IEP goal." },
    ],
  }),
  component: GoalPage,
});

function GoalPage() {
  const { goalId } = Route.useParams();
  const goal = useStore((s) => s.goals.find((g) => g.id === goalId));
  const student = useStore((s) => s.students.find((x) => x.id === goal?.studentId));
  const all = useStore((s) => s.entries);
  const role = useStore((s) => s.role);
  const openData = useStore((s) => s.openData);
  const [editing, setEditing] = useState(false);
  const entries = useMemo(() => all.filter((e) => e.goalId === goalId), [all, goalId]);
  const readOnly = role !== "case_manager";

  if (!goal || !student || (readOnly && !student.sharedWith.includes(role))) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-semibold">Goal not available</h1>
        <Button asChild className="mt-6"><Link to="/">Back to caseload</Link></Button>
      </div>
    );
  }

  function exportCSV() {
    const head = goal!.method === "percentage" ? ["Date", "Correct", "Total", "Percent", "Evidence source", "Notes"]
      : ["Date", goal!.method === "observation" ? "Observation" : "Result", "Evidence source", "Notes"];
    const rows = sortByDate(entries).map((e) =>
      goal!.method === "percentage"
        ? [e.date, e.correct, e.total, e.value != null ? Math.round(e.value) : "", e.source, e.notes]
        : [e.date, goal!.method === "observation" ? e.text : e.value, e.source, e.notes],
    );
    downloadFile(`${student!.name.replace(/\W+/g, "_")}_${goal!.area}.csv`, toCSV([head, ...rows]));
  }

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.name, to: "/student/$studentId", params: { studentId: student.id } }, { label: `${goal.area} goal` }]} />
      <header className="mb-6 rounded-2xl border bg-card p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-accent px-2 py-0.5 text-sm font-semibold text-accent-foreground">{goal.area}</span>
          <StatusBadge status={goalStatus(goal, entries)} />
        </div>
        <h1 className="mt-3 text-2xl font-bold">{goal.description}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div><dt className="text-muted-foreground">Student</dt><dd className="font-medium">{student.name}</dd></div>
          <div><dt className="text-muted-foreground">Measured by</dt><dd className="font-medium">{METHOD_LABELS[goal.method]}</dd></div>
          {goal.method !== "observation" && (
            <>
              <div><dt className="text-muted-foreground">Baseline</dt><dd className="font-medium">{formatNumber(goal, goal.baseline)} on {fmtDate(goal.baselineDate)}</dd></div>
              <div><dt className="text-muted-foreground">Target</dt><dd className="font-medium">{formatNumber(goal, goal.target)} by {fmtDate(goal.targetDate)}</dd></div>
            </>
          )}
        </dl>
        <div className="mt-5 flex flex-wrap gap-2 no-print">
          {!readOnly && <Button onClick={() => openData({ goalId })}><Plus className="size-4" aria-hidden="true" /> Add progress data</Button>}
          <Button variant="outline" asChild><Link to="/tracker/$goalId" params={{ goalId }}><Printer className="size-4" aria-hidden="true" /> Print tracker</Link></Button>
          <Button variant="outline" onClick={exportCSV}><Download className="size-4" aria-hidden="true" /> Export CSV</Button>
          {!readOnly && <Button variant="ghost" onClick={() => setEditing(true)}><Pencil className="size-4" aria-hidden="true" /> Edit goal</Button>}
        </div>
      </header>

      {goal.method === "observation" ? (
        <section aria-labelledby="tl-h" className="space-y-4">
          <h2 id="tl-h" className="text-xl font-semibold">Observation timeline</h2>
          <ObservationTimeline goal={goal} entries={entries} readOnly={readOnly} />
        </section>
      ) : (
        <>
          <section aria-labelledby="graph-h" className="mb-6 rounded-2xl border bg-card p-5">
            <h2 id="graph-h" className="mb-3 text-xl font-semibold">Progress graph</h2>
            <GoalChart goal={goal} entries={entries} tableId="data-table" />
          </section>
          <section aria-labelledby="table-h" className="space-y-3">
            <h2 id="table-h" className="text-xl font-semibold">Tracking table</h2>
            <EntryTable goal={goal} entries={entries} readOnly={readOnly} id="data-table" />
          </section>
        </>
      )}
      <GoalForm open={editing} onClose={() => setEditing(false)} studentId={student.id} goal={goal} />
    </div>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCurrentPeriod, useStore } from "@/lib/store";
import { explainGoal, goalView } from "@/lib/stats";
import type { Objective } from "@/lib/types";
import { newReport } from "@/lib/reports";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Crumbs } from "@/components/Crumbs";
import { ObjectivePanel } from "@/components/ObjectivePanel";
import { StatusBadge } from "@/components/StatusBadge";
import { GoalForm, ObjectiveForm } from "@/components/GoalForm";

export const Route = createFileRoute("/goal/$goalId")({
  head: () => ({
    meta: [
      { title: "Goal progress — Progress Path" },
      { name: "description", content: "Objectives, graphs and evidence tables for one IEP goal." },
      { property: "og:title", content: "Goal progress — Progress Path" },
      { property: "og:description", content: "Objectives, graphs and evidence tables for one IEP goal." },
    ],
  }),
  component: GoalPage,
});

function GoalPage() {
  const { goalId } = Route.useParams();
  const goal = useStore((s) => s.goals.find((g) => g.id === goalId));
  const student = useStore((s) => s.students.find((x) => x.id === goal?.studentId));
  const objectives = useStore((s) => s.objectives);
  const entries = useStore((s) => s.entries);
  const role = useStore((s) => s.role);
  const saveReport = useStore((s) => s.saveReport);
  const deleteGoal = useStore((s) => s.deleteGoal);
  const period = useCurrentPeriod();
  const navigate = useNavigate();
  const [editingGoal, setEditingGoal] = useState(false);
  const [deletingGoal, setDeletingGoal] = useState(false);
  const [objForm, setObjForm] = useState<{ open: boolean; objective?: Objective }>({ open: false });
  const view = useMemo(() => (goal ? goalView(goal, objectives, entries, period) : null), [goal, objectives, entries, period]);
  const readOnly = role !== "case_manager";

  if (!goal || !student || !view || (readOnly && !student.sharedWith.includes(role))) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-semibold">Goal not available</h1>
        <Button asChild className="mt-6"><Link to="/">Back to caseload</Link></Button>
      </div>
    );
  }

  function generateStatement() {
    const r = newReport(student!.id, [goalId], period);
    r.title = `${goal!.area} progress statement — ${period.name}`;
    saveReport(r);
    navigate({ to: "/report/$reportId", params: { reportId: r.id } });
  }

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.initials, to: "/student/$studentId", params: { studentId: student.id } }, { label: `${goal.area} goal` }]} />
      <header className="mb-6 rounded-2xl border bg-card p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-accent px-2 py-0.5 text-sm font-semibold text-accent-foreground">{goal.area}</span>
          <StatusBadge status={view.status} explain={explainGoal(view)} />
          <span className="text-sm text-muted-foreground">Status for {period.name} · a goal takes the status of its lowest objective</span>
        </div>
        <h1 className="mt-3 text-2xl font-bold">{goal.description}</h1>
        <p className="mt-2 text-muted-foreground">Student {student.initials} · Grade {student.grade} · {view.objectives.length} {view.objectives.length === 1 ? "objective" : "objectives"}</p>
        <div className="no-print mt-5 flex flex-wrap gap-2">
          {!readOnly && (
            <>
              <Button onClick={generateStatement} data-tour="generate-statement"><FileText className="size-4" aria-hidden="true" /> Generate progress statement</Button>
              <Button variant="outline" onClick={() => setObjForm({ open: true })} data-tour="add-objective"><Plus className="size-4" aria-hidden="true" /> Add objective</Button>
              <Button variant="ghost" onClick={() => setEditingGoal(true)}><Pencil className="size-4" aria-hidden="true" /> Edit goal</Button>
              <Button variant="ghost" onClick={() => setDeletingGoal(true)}><Trash2 className="size-4" aria-hidden="true" /> Delete goal</Button>
            </>
          )}
        </div>
      </header>

      <div className="space-y-4" data-tour="objective-cards">
        {view.objectives.length === 0 && (
          <p className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">No objectives yet. Add the short-term steps from the IEP.</p>
        )}
        {view.objectives.map(({ o, entries: oe, check }, i) => (
          <ObjectivePanel key={o.id} n={i + 1} objective={o} entries={oe} check={check} readOnly={readOnly} defaultOpen
            studentInitials={student.initials} onEdit={() => setObjForm({ open: true, objective: o })} />
        ))}
      </div>

      <GoalForm open={editingGoal} onClose={() => setEditingGoal(false)} studentId={student.id} goal={goal} />
      <ObjectiveForm open={objForm.open} objective={objForm.objective} goalId={goalId} onClose={() => setObjForm({ open: false })} />
      <AlertDialog open={deletingGoal} onOpenChange={setDeletingGoal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this goal?</AlertDialogTitle>
            <AlertDialogDescription>The goal, its objectives and all of their evidence will be removed. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => {
              deleteGoal(goalId);
              toast.success("Goal deleted");
              navigate({ to: "/student/$studentId", params: { studentId: student.id } });
            }}>Delete goal</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { toast } from "sonner";
import { useCurrentPeriod, useStore } from "@/lib/store";
import { explainGoal, explainObjective, goalView } from "@/lib/stats";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Crumbs } from "@/components/Crumbs";
import { GoalChart } from "@/components/GoalChart";
import { EntryTable } from "@/components/EntryList";
import { StatusBadge } from "@/components/StatusBadge";

export const Route = createFileRoute("/share/$studentId")({
  head: () => ({
    meta: [
      { title: "Shared read-only view — Progress Path" },
      { name: "description", content: "A read-only view of a student's goals, graphs and evidence for other educators." },
      { property: "og:title", content: "Shared read-only view — Progress Path" },
      { property: "og:description", content: "A read-only view of a student's goals, graphs and evidence for other educators." },
    ],
  }),
  component: SharePage,
});

const SHAREABLE: Role[] = ["gen_ed", "service_provider"];

/** Sharing is switched off in this prototype. Set to true to bring the read-only preview back. */
const SHARE_ENABLED = false;

function SharePage() {
  const { studentId } = Route.useParams();
  if (!SHARE_ENABLED) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-semibold">This function is not available at this time.</h1>
        <p className="mt-2 text-muted-foreground">Sharing a read-only view with other teachers isn't ready in this prototype yet.</p>
        <Button asChild className="mt-6"><Link to="/student/$studentId" params={{ studentId }}>Back to the student</Link></Button>
      </div>
    );
  }
  return <SharePreview />;
}

function SharePreview() {
  const { studentId } = Route.useParams();
  const student = useStore((s) => s.students.find((x) => x.id === studentId));
  const goals = useStore((s) => s.goals);
  const objectives = useStore((s) => s.objectives);
  const entries = useStore((s) => s.entries);
  const role = useStore((s) => s.role);
  const updateStudent = useStore((s) => s.updateStudent);
  const period = useCurrentPeriod();

  if (!student || (role !== "case_manager" && !student.sharedWith.includes(role))) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-semibold">Student not available</h1>
        <Button asChild className="mt-6"><Link to="/">Back to caseload</Link></Button>
      </div>
    );
  }

  const views = goals.filter((g) => g.studentId === studentId).map((g) => goalView(g, objectives, entries, period));
  const toggle = (r: Role, on: boolean) => {
    updateStudent(studentId, { sharedWith: on ? [...student.sharedWith, r] : student.sharedWith.filter((x) => x !== r) });
    toast.success(on ? `Shared with ${ROLE_LABELS[r]}` : `No longer shared with ${ROLE_LABELS[r]}`);
  };

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.initials, to: "/student/$studentId", params: { studentId } }, { label: "Shared view" }]} />
      {role === "case_manager" && (
        <section className="no-print mb-6 rounded-2xl border bg-accent/50 p-5" aria-labelledby="share-h">
          <h1 id="share-h" className="text-xl font-semibold">Share a read-only view of {student.initials}</h1>
          <p className="mt-1 text-muted-foreground">
            Demo only — no link is sent. Educators you share with see goals, graphs and tables, can't edit, and never see notes you marked private.
            Switch roles in Settings to see it as they do.
          </p>
          <fieldset className="mt-3 flex flex-wrap gap-4">
            <legend className="sr-only">Share with</legend>
            {SHAREABLE.map((r) => (
              <label key={r} className="flex items-center gap-2">
                <Checkbox checked={student.sharedWith.includes(r)} onCheckedChange={(c) => toggle(r, c === true)} />
                <span className="font-medium">{ROLE_LABELS[r]}</span>
              </label>
            ))}
          </fieldset>
        </section>
      )}

      <div className="mb-6 flex items-center gap-2 rounded-xl border border-info/30 bg-info-soft px-4 py-3 text-info">
        <Eye className="size-5" aria-hidden="true" />
        <p className="font-medium">Preview: read-only view of {student.initials} (Grade {student.grade}) · Status for {period.name}</p>
      </div>

      <div className="space-y-6">
        {views.map((v) => (
          <section key={v.goal.id} className="space-y-4 rounded-2xl border bg-card p-5" aria-labelledby={`sg-${v.goal.id}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-accent px-2 py-0.5 text-sm font-semibold text-accent-foreground">{v.goal.area}</span>
              <StatusBadge status={v.status} explain={explainGoal(v)} />
            </div>
            <h2 id={`sg-${v.goal.id}`} className="text-lg font-semibold">{v.goal.description}</h2>
            {v.objectives.map(({ o, entries: oe, check }, i) => (
              <div key={o.id} className="space-y-3 rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-medium">Objective {i + 1}: {o.description}</h3>
                  <StatusBadge status={check.status} explain={explainObjective(o, check)} />
                </div>
                <GoalChart goal={o} entries={oe} height={220} tableId={`share-${o.id}`} />
                <EntryTable objective={o} entries={oe} readOnly id={`share-${o.id}`} />
              </div>
            ))}
          </section>
        ))}
        {views.length === 0 && <p className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">No goals yet.</p>}
      </div>
    </div>
  );
}

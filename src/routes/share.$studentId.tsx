import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Eye } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { fmtDate } from "@/lib/dates";
import { formatNumber } from "@/lib/stats";
import { Crumbs } from "@/components/Crumbs";
import { GoalChart } from "@/components/GoalChart";
import { EntryTable, ObservationTimeline } from "@/components/EntryList";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/share/$studentId")({
  head: () => ({
    meta: [
      { title: "Shared educator view — GoalPost" },
      { name: "description", content: "Read-only view of a student's IEP goals, graphs and data for the support team." },
      { property: "og:title", content: "Shared educator view — GoalPost" },
      { property: "og:description", content: "Read-only view of a student's IEP goals, graphs and data for the support team." },
    ],
  }),
  component: Share,
});

function Share() {
  const { studentId } = Route.useParams();
  const student = useStore((s) => s.students.find((x) => x.id === studentId));
  const allGoals = useStore((s) => s.goals);
  const all = useStore((s) => s.entries);
  const update = useStore((s) => s.updateStudent);
  const role = useStore((s) => s.role);
  const goals = useMemo(() => allGoals.filter((g) => g.studentId === studentId), [allGoals, studentId]);
  if (!student) return <p className="py-20 text-center">Student not found.</p>;

  const toggle = (r: Role, on: boolean) =>
    update(student.id, { sharedWith: on ? [...new Set([...student.sharedWith, r])] : student.sharedWith.filter((x) => x !== r) });

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.name, to: "/student/$studentId", params: { studentId } }, { label: "Shared view" }]} />
      {role === "case_manager" && (
        <section className="no-print mb-6 rounded-2xl border bg-card p-5">
          <h1 className="text-2xl font-bold">Share a read-only view</h1>
          <p className="mt-1 text-muted-foreground">Shared educators see goals, graphs and tables only. They can't edit, and private notes are hidden. <strong>Demo only</strong> — no link is actually sent.</p>
          <fieldset className="mt-4 flex flex-wrap gap-6">
            <legend className="mb-2 font-medium">Who can view {student.name}?</legend>
            {(["gen_ed", "service_provider"] as Role[]).map((r) => (
              <label key={r} className="flex items-center gap-2">
                <Checkbox checked={student.sharedWith.includes(r)} onCheckedChange={(c) => toggle(r, c === true)} />
                {ROLE_LABELS[r]}
              </label>
            ))}
          </fieldset>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(window.location.href); toast.success("Demo link copied"); }}>Copy demo link</Button>
            <Button variant="ghost" asChild><Link to="/settings">Switch role in Settings to try it</Link></Button>
          </div>
        </section>
      )}
      <div className="mb-6 flex items-center gap-2 rounded-xl border border-info/30 bg-info-soft p-3 text-info">
        <Eye className="size-5" aria-hidden="true" />
        <p className="font-medium">Preview: what a shared educator sees for {student.name}</p>
      </div>
      <div className="space-y-6">
        {goals.map((g) => {
          const ge = all.filter((e) => e.goalId === g.id);
          return (
            <article key={g.id} className="space-y-4 rounded-2xl border bg-card p-5">
              <div>
                <span className="rounded-md bg-accent px-2 py-0.5 text-sm font-semibold text-accent-foreground">{g.area}</span>
                <h2 className="mt-2 text-lg font-semibold">{g.description}</h2>
                {g.method !== "observation" && (
                  <p className="text-sm text-muted-foreground">Baseline {formatNumber(g, g.baseline)} · Target {formatNumber(g, g.target)} by {fmtDate(g.targetDate)}</p>
                )}
              </div>
              {g.method === "observation" ? (
                <ObservationTimeline goal={g} entries={ge} readOnly />
              ) : (
                <>
                  <GoalChart goal={g} entries={ge} height={240} tableId={`t-${g.id}`} />
                  <EntryTable goal={g} entries={ge} readOnly id={`t-${g.id}`} />
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

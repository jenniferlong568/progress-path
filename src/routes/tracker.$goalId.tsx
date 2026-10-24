import { createFileRoute, Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtDate } from "@/lib/dates";
import { formatNumber } from "@/lib/stats";
import { METHOD_LABELS, RATING_LABELS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Crumbs } from "@/components/Crumbs";

export const Route = createFileRoute("/tracker/$goalId")({
  head: () => ({
    meta: [
      { title: "Printable tracker — GoalPost" },
      { name: "description", content: "Blank paper data sheet for recording IEP goal progress by hand." },
      { property: "og:title", content: "Printable tracker — GoalPost" },
      { property: "og:description", content: "Blank paper data sheet for recording IEP goal progress by hand." },
    ],
  }),
  component: Tracker,
});

function Tracker() {
  const { goalId } = Route.useParams();
  const goal = useStore((s) => s.goals.find((g) => g.id === goalId));
  const student = useStore((s) => s.students.find((x) => x.id === goal?.studentId));
  if (!goal || !student) return <p className="py-20 text-center">Goal not found.</p>;
  const cols =
    goal.method === "percentage" ? ["Date", "Correct", "Total", "%", "Source", "Initials", "Notes"]
    : goal.method === "rating" ? ["Date", "Rating (1–4)", "Source", "Initials", "Notes"]
    : goal.method === "observation" ? ["Date", "What I observed", "Source", "Initials"]
    : ["Date", "Count", "Source", "Initials", "Notes"];
  const wide = goal.method === "observation" ? "What I observed" : "Notes";

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.name, to: "/student/$studentId", params: { studentId: student.id } }, { label: `${goal.area} goal`, to: "/goal/$goalId", params: { goalId } }, { label: "Printable tracker" }]} />
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-accent/50 p-4">
        <p>This sheet prints in black and white. Fill it in by hand, then enter the data later.</p>
        <div className="flex gap-2">
          <Button variant="outline" asChild><Link to="/goal/$goalId" params={{ goalId }}>Back to goal</Link></Button>
          <Button onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" /> Print</Button>
        </div>
      </div>
      <article className="rounded-2xl border bg-card p-8 text-foreground print-plain">
        <div className="flex items-baseline justify-between border-b-2 border-foreground pb-2">
          <h1 className="text-2xl font-bold">Progress data sheet</h1>
          <span className="text-sm">GoalPost</span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <div><dt className="inline font-semibold">Student: </dt><dd className="inline">{student.name} (Grade {student.grade})</dd></div>
          <div><dt className="inline font-semibold">Goal area: </dt><dd className="inline">{goal.area}</dd></div>
          <div className="col-span-2"><dt className="inline font-semibold">Goal: </dt><dd className="inline">{goal.description}</dd></div>
          <div><dt className="inline font-semibold">Measured by: </dt><dd className="inline">{METHOD_LABELS[goal.method]}</dd></div>
          {goal.method !== "observation" && (
            <div><dt className="inline font-semibold">Baseline → Target: </dt><dd className="inline">{formatNumber(goal, goal.baseline)} ({fmtDate(goal.baselineDate)}) → {formatNumber(goal, goal.target)} by {fmtDate(goal.targetDate)}</dd></div>
          )}
        </dl>
        {goal.method === "rating" && (
          <p className="mt-3 text-sm">Rating key: {Object.entries(RATING_LABELS).map(([k, v]) => `${k} = ${v}`).join(" · ")}</p>
        )}
        <p className="mt-2 text-sm">Sources: TO = Teacher observation · WS = Work sample · CA = Classroom assessment · CBM = Curriculum-based measure · RSP = Related service provider</p>
        <table className="mt-5 w-full border-collapse text-sm">
          <thead>
            <tr>{cols.map((c) => <th key={c} scope="col" className={`border border-foreground p-2 text-left ${c === wide ? "w-2/5" : ""}`}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: 15 }).map((_, i) => (
              <tr key={i}>{cols.map((c) => <td key={c} className="h-9 border border-foreground p-2"><span className="sr-only">Blank</span></td>)}</tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-xs">Printed {fmtDate(new Date().toISOString().slice(0, 10))} · {student.name}</p>
      </article>
    </div>
  );
}

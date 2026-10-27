import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtDate, todayISO } from "@/lib/dates";
import { fmtNum } from "@/lib/stats";
import { METHOD_LABELS, RATING_LABELS, type Method } from "@/lib/types";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/tracker/$objectiveId")({
  head: () => ({
    meta: [
      { title: "Printable tracker — Progress Path" },
      { name: "description", content: "A black-and-white paper data sheet for one IEP objective." },
      { property: "og:title", content: "Printable tracker — Progress Path" },
      { property: "og:description", content: "A black-and-white paper data sheet for one IEP objective." },
    ],
  }),
  component: TrackerPage,
});

const ROWS = 15;

function columns(method: Method, unit: string): { label: string; wide?: boolean }[] {
  switch (method) {
    case "percentage": return [{ label: "Date" }, { label: "Correct" }, { label: "Total" }, { label: "%" }, { label: "Evidence source" }, { label: "Initials" }, { label: "Notes", wide: true }];
    case "frequency": return [{ label: "Date" }, { label: "Tally" , wide: true }, { label: "Times" }, { label: "Minutes watched" }, { label: "Initials" }, { label: "Notes", wide: true }];
    case "duration": return [{ label: "Date" }, { label: "Start" }, { label: "Stop" }, { label: "Minutes" }, { label: "Out of (min)" }, { label: "Initials" }, { label: "Notes", wide: true }];
    case "rating": return [{ label: "Date" }, { label: "Rating (circle)" }, { label: "Evidence source" }, { label: "Initials" }, { label: "Notes", wide: true }];
    case "observation": return [{ label: "Date" }, { label: "What I observed", wide: true }, { label: "Initials" }];
    default: return [{ label: "Date" }, { label: `Number of ${unit}` }, { label: "Evidence source" }, { label: "Initials" }, { label: "Notes", wide: true }];
  }
}

function TrackerPage() {
  const { objectiveId } = Route.useParams();
  const o = useStore((s) => s.objectives.find((x) => x.id === objectiveId));
  const goal = useStore((s) => s.goals.find((g) => g.id === o?.goalId));
  const student = useStore((s) => s.students.find((x) => x.id === goal?.studentId));

  if (!o || !goal || !student) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-semibold">Objective not found</h1>
        <Button asChild className="mt-6"><Link to="/">Back to caseload</Link></Button>
      </div>
    );
  }

  const cols = columns(o.method, o.unit);
  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" asChild>
          <Link to="/goal/$goalId" params={{ goalId: goal.id }}><ArrowLeft className="size-4" aria-hidden="true" /> Back to goal</Link>
        </Button>
        <Button onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" /> Print tracker</Button>
      </div>

      <article className="bg-white p-6 text-black print:p-0" style={{ colorScheme: "light" }}>
        <header className="border-b-2 border-black pb-3">
          <p className="text-sm">Progress Path · Paper data sheet · Printed {fmtDate(todayISO())}</p>
          <h1 className="mt-1 text-2xl font-bold">Student: {student.initials} <span className="font-normal">· Grade {student.grade}</span></h1>
        </header>
        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div className="sm:col-span-2"><dt className="font-semibold">Goal ({goal.area})</dt><dd>{goal.description}</dd></div>
          <div className="sm:col-span-2"><dt className="font-semibold">Objective</dt><dd>{o.description}</dd></div>
          <div><dt className="font-semibold">Measured by</dt><dd>{METHOD_LABELS[o.method]}{o.method !== "observation" && o.method !== "rating" ? ` · ${o.unit}` : ""}</dd></div>
          {o.method !== "observation" && (
            <div><dt className="font-semibold">Baseline → Target</dt><dd>{fmtNum(o, o.baseline)} ({fmtDate(o.baselineDate)}) → {fmtNum(o, o.target)} by {fmtDate(o.targetDate)}</dd></div>
          )}
        </dl>
        {o.method === "rating" && (
          <p className="mt-3 text-sm"><strong>Rating scale:</strong> {Object.entries(RATING_LABELS).map(([k, v]) => `${k} = ${v}`).join(" · ")}</p>
        )}
        <table className="mt-5 w-full border-collapse text-sm">
          <caption className="sr-only">Blank data collection table with {ROWS} rows</caption>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.label} scope="col" className={`border border-black p-2 text-left ${c.wide ? "w-1/3" : ""}`}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, i) => (
              <tr key={i} className={o.method === "observation" ? "h-16" : "h-10"}>
                {cols.map((c) => (
                  <td key={c.label} className="border border-black p-1 text-center align-middle">
                    {c.label === "Rating (circle)" ? "1   2   3   4" : c.label === "%" ? "%" : ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-xs">Enter these results in Progress Path later with “Add evidence”.</p>
      </article>
    </div>
  );
}

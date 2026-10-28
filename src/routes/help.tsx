import { createFileRoute } from "@tanstack/react-router";
import { TOUR_STEPS } from "@/components/Tour";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help — Progress Path" },
      { name: "description", content: "Step-by-step guide to tracking IEP goals and creating progress summaries in Progress Path." },
      { property: "og:title", content: "Help — Progress Path" },
      { property: "og:description", content: "Step-by-step guide to tracking IEP goals and creating progress summaries in Progress Path." },
    ],
  }),
  component: Help,
});

const TERMS = [
  ["IEP", "Individualized Education Program — the plan that lists a student's goals and supports."],
  ["Baseline", "Where the student was when the goal started."],
  ["Goal", "A yearly goal from the IEP, like reading fluently."],
  ["Objective", "A short-term step toward a goal. Evidence is recorded for each objective."],
  ["Target", "The level the student is working toward by the target date."],
  ["Evidence source", "Where a result came from, like a work sample or a test."],
  ["On track", "The average of the 3 latest results is at or near where a straight line from baseline to target says it should be today."],
  ["Needs more data", "Fewer than 3 results have been recorded in the reporting period."],
  ["Reporting period", "A date range, like Quarter 1, used for statuses and reports. Set the name, start and end dates in Settings."],
];

function Help() {
  const startTour = useStore((s) => s.startTour);
  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold">Help guide</h1>
        <Button variant="outline" onClick={startTour}>Restart tour</Button>
      </div>
      <ol className="space-y-4">
        {TOUR_STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-4 rounded-2xl border bg-card p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent" aria-hidden="true">
              <s.icon className="size-6 text-primary" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Step {i + 1}: {s.title}</h2>
              <p className="mt-1 text-muted-foreground">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Words we use</h2>
        <dl className="mt-3 space-y-3">
          {TERMS.map(([t, d]) => (
            <div key={t}><dt className="font-semibold">{t}</dt><dd className="text-muted-foreground">{d}</dd></div>
          ))}
        </dl>
      </section>
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Keyboard tips</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Press Tab to move between buttons and fields; Shift+Tab goes back.</li>
          <li>Press Esc to close any pop-up window or the tour.</li>
          <li>Every graph has a “View data as table” link that jumps to the same data in a table.</li>
        </ul>
      </section>
    </div>
  );
}

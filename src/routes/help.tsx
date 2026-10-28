import { createFileRoute, Link } from "@tanstack/react-router";
import { PlayCircle } from "lucide-react";
import { TOUR_STEPS } from "@/components/Tour";
import { useStore } from "@/lib/store";
import { STATUS_CONFIG } from "@/lib/status-config";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help — Progress Path" },
      { name: "description", content: "Step-by-step guide to tracking IEP goals and making progress reports in Progress Path." },
      { property: "og:title", content: "Help — Progress Path" },
      { property: "og:description", content: "Step-by-step guide to tracking IEP goals and making progress reports in Progress Path." },
    ],
  }),
  component: Help,
});

/**
 * Video walkthrough (about 3 minutes). Paste an embed link here when it's recorded,
 * e.g. "https://www.youtube-nocookie.com/embed/VIDEO_ID". Until then a placeholder shows.
 */
const VIDEO_EMBED_URL = "";

const pct = (x: number) => `${Math.round(x * 100)}%`;
const TERMS = [
  ["IEP", "Individualized Education Program — the plan that lists a student's goals and supports."],
  ["Goal", "A yearly goal from the IEP, like reading fluently."],
  ["Objective", "A short-term step toward a goal. Evidence is recorded for each objective."],
  ["Baseline", "Where the student was when the goal started."],
  ["Target", "The level the student is working toward by the target date."],
  ["Expected progress", "A straight line from the baseline (on the baseline date) to the target (on the target date). It says where the student should be on any day."],
  ["On track", `The average of this period's results is ${pct(STATUS_CONFIG.onTrackAt)} or more of the expected progress for today.`],
  ["Slightly below", `The average is ${pct(STATUS_CONFIG.slightlyBelowAt)}–${Math.round(STATUS_CONFIG.onTrackAt * 100) - 1}% of the expected progress.`],
  ["Critically below", `The average is under ${pct(STATUS_CONFIG.slightlyBelowAt)} of the expected progress.`],
  ["Needs more data", `Fewer than ${STATUS_CONFIG.minDataPoints} results in the reporting period.`],
  ["Goal met", "The most recent result has reached the target."],
  ["Goal status", "A goal takes the status of its lowest objective."],
  ["Progress rating", "The rating printed for each goal on a progress report, such as “Making sufficient progress to meet the goal by the end of the IEP”. It is suggested from the data and you can change it."],
  ["Evidence source", "Where a result came from, like a work sample or a test."],
  ["Reporting period", "A date range, like Quarter 1, used for statuses and reports. Set the name, start and end dates in Settings."],
];

const REPORT_STEPS: [string, string][] = [
  ["Record evidence all period", `Add evidence to each objective during the reporting period. Statuses need at least ${STATUS_CONFIG.minDataPoints} results per objective in the period.`],
  ["Check the reporting period", "In Settings, make sure the period (for example Quarter 1) has the right dates and is marked Current."],
  ["Generate a progress statement", "On the student page, click “Generate progress statement” on a goal. It's written for families by default; switch to “Teachers (technical)” if you need it. Edit the text, then Save."],
  ["Open the progress report", "Click “Save & open progress report” in the statement window, or go to the student's Reports tab and click “Create progress report”. Every goal gets a statement filled in from the data."],
  ["Review each goal", "Check the progress rating (suggested from the data — change it if you disagree), the objectives table, the statement, and add notes or next steps. Fill in the report date and your name at the top."],
  ["Spanish-speaking families", "Switch “Report language” to Español. Labels and statements change to Spanish. Add Spanish wording on goals and objectives (in their edit forms) for anything listed as still in English, and have a qualified translator review before sharing."],
  ["Save and print", "Click “Save draft” or “Mark final”, then “Print progress report”. Choose “Save as PDF” in the print window to keep a copy. Menus and buttons don't print, and each goal starts on a new page."],
];

function Help() {
  const startTour = useStore((s) => s.startTour);
  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold">Help guide</h1>
        <Button onClick={startTour}><PlayCircle className="size-4" aria-hidden="true" /> Take the guided tour</Button>
      </div>

      <section aria-labelledby="video-h" className="rounded-2xl border bg-card p-6">
        <h2 id="video-h" className="text-xl font-semibold">Video walkthrough (about 3 minutes)</h2>
        <div className="mt-3 aspect-video overflow-hidden rounded-xl border border-dashed bg-muted/40">
          {VIDEO_EMBED_URL ? (
            <iframe src={VIDEO_EMBED_URL} title="Progress Path video walkthrough" className="size-full" allow="fullscreen; picture-in-picture" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
              <PlayCircle className="size-10" aria-hidden="true" />
              <p className="font-medium">Video coming soon</p>
              <p className="text-sm">Until then, the guided tour shows every step on the real pages.</p>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="tour-h" className="space-y-4">
        <div>
          <h2 id="tour-h" className="text-2xl font-semibold">The guided tour, step by step</h2>
          <p className="text-muted-foreground">The tour follows one sample student, TS, from start to finish. It uses sample data and your own data comes back when it ends.</p>
        </div>
        <ol className="space-y-3">
          {TOUR_STEPS.map((s) => (
            <li key={s.title} className="flex gap-4 rounded-2xl border bg-card p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent" aria-hidden="true">
                <s.icon className="size-6 text-primary" />
              </span>
              <div>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="report-h" className="rounded-2xl border bg-card p-6">
        <h2 id="report-h" className="text-2xl font-semibold">How to make a progress report</h2>
        <ol className="mt-4 space-y-4">
          {REPORT_STEPS.map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground" aria-hidden="true">{i + 1}</span>
              <div>
                <h3 className="font-semibold">{t}</h3>
                <p className="text-muted-foreground">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <h3 className="mt-6 font-semibold">What's on the report</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Student initials, grade, school year, reporting period and dates</li>
          <li>Each annual goal written out, with how it is measured</li>
          <li>Baseline, target and current performance (with units) for each objective, and its status</li>
          <li>A progress rating for each goal and the progress statement</li>
          <li>Notes or next steps, the report date, the case manager or teacher, and a signature line</li>
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">
          Need paper data sheets during the period? Open a goal and use “Print tracker” on an objective. Reporting periods are set in <Link to="/settings" className="text-primary underline underline-offset-4">Settings</Link>.
        </p>
      </section>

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

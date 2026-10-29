import { useEffect, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { BarChart3, CalendarRange, ClipboardPlus, FileText, Gauge, Languages, LayoutGrid, ListPlus, Pause, Play, Printer, RotateCcw, Target, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { TOUR, ensureTourData, type Stage } from "@/lib/tour";

export interface TourStep {
  icon: typeof LayoutGrid;
  path: string;
  /** data-tour attribute of the element to highlight */
  target: string;
  title: string;
  body: string;
  /** Sample-student data this step needs (added when the step opens) */
  stage?: Stage;
}

const T = TOUR;
/** One sample student, end to end, on the real pages. */
export const TOUR_STEPS: TourStep[] = [
  { icon: LayoutGrid, path: "/", target: "status-legend", title: "Your caseload at a glance", body: "Pick the reporting period here; statuses use it. “At a glance” counts goals by status: On track, Slightly below, Critically below, Needs more data and Goal met. In this tour we'll follow one sample student, TS, from start to finish." },
  { icon: UserPlus, path: "/", target: "add-student", title: "1. Add a student", body: "Click “Add student”. Students are identified by two-letter initials only — never a name. Click Next and we'll add sample student TS for you." },
  { icon: Target, path: `/student/${T.student}`, target: "add-goal", stage: "student", title: "2. Add a goal", body: "TS's profile is ready. Click “Add goal”, copy the annual goal from the IEP, and fill in its first objective: what is measured, the unit, the baseline and the target. Click Next and we'll add a reading goal." },
  { icon: ListPlus, path: `/student/${T.student}`, target: `add-objective-${T.goal}`, stage: "goal", title: "3. Add objectives", body: "A goal can have several objectives (short-term steps). Use “Add objective” on the goal for each one. We've added a second objective for TS: answering questions about a passage." },
  { icon: ClipboardPlus, path: `/goal/${T.goal}`, target: `add-evidence-${T.o1}`, stage: "objective", title: "4. Add evidence", body: "Open an objective and click “Add evidence”. The fields match what is measured — words per minute here; “correct out of trials” asks for both numbers and works out the percent. Each entry has a date, a description and where the work is stored. Click Next and we'll add three results." },
  { icon: BarChart3, path: `/goal/${T.goal}`, target: `table-${T.o1}`, stage: "evidence", title: "The results appear right away", body: "New evidence shows in the table and on the graph immediately, and the objective's status updates. The ⓘ next to a status explains the numbers behind it." },
  { icon: Gauge, path: "/", target: "status-legend", stage: "evidence", title: "5. See the status update in At a glance", body: "Back on the caseload, “At a glance” already includes TS: with three good results for each objective, TS's reading goal counts as On track. Nothing needs refreshing." },
  { icon: Printer, path: `/goal/${T.goal}`, target: `tracker-${T.o1}`, stage: "evidence", title: "Printable tracker", body: "Prefer paper? “Print tracker” on each objective opens a black-and-white data sheet with columns that match the measurement. Fill it in by hand and enter the results later." },
  { icon: FileText, path: `/goal/${T.goal}`, target: "generate-statement", stage: "evidence", title: "6. Generate a progress statement", body: "“Generate progress statement” writes a statement from the data — for families by default, or a teacher version. You can edit it before saving. Click Next to open TS's progress report." },
  { icon: FileText, path: `/report/${T.report}`, target: "report-doc", stage: "report", title: "The progress report", body: "Everything a standard IEP progress report needs: student, school year and period, each goal with its measurement, baseline, target and current performance, a progress rating, the statement, and notes / next steps. It opens as it will print; click Edit to change ratings, statements or notes." },
  { icon: Languages, path: `/report/${T.report}`, target: "report-settings", stage: "report", title: "Language, wording and period", body: "Switch the report between English and Spanish, choose family or teacher wording, and pick the reporting period. Spanish text is generated from templates and marked for review by a qualified translator." },
  { icon: Printer, path: `/report/${T.report}`, target: "print-report", stage: "report", title: "7. Print the progress report", body: "“Print progress report” prints a clean page without menus or buttons, each goal on its own page. Choose “Save as PDF” in the print window to keep a copy." },
  { icon: CalendarRange, path: "/settings", target: "periods", title: "Set reporting periods", body: "In Settings, set the name, start date and end date of each reporting period (Quarter 1–4 by default). Statuses and reports use the period marked Current. That's the tour — your own data comes back when you finish." },
];

const AUTO_MS = 18000;

export function Tour() {
  const open = useStore((s) => s.tourOpen);
  const i = useStore((s) => s.tourStep);
  const setI = useStore((s) => s.setTourStep);
  const end = useStore((s) => s.endTour);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const [auto, setAuto] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const step = TOUR_STEPS[i];
  const last = i === TOUR_STEPS.length - 1;

  useEffect(() => {
    if (!open || !step) return;
    if (step.stage) ensureTourData(step.stage);
    if (pathname !== step.path) navigate({ to: step.path as "/" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, i]);

  useEffect(() => {
    if (!open) return;
    let scrolled = false;
    const tick = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (!el) return setRect(null);
      if (!scrolled) { el.scrollIntoView({ block: "center" }); scrolled = true; }
      const r = el.getBoundingClientRect();
      setRect((p) => (p && p.top === r.top && p.left === r.left && p.width === r.width && p.height === r.height ? p : { top: r.top, left: r.left, width: r.width, height: r.height }));
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [open, i, pathname, step?.target]);

  useEffect(() => { setElapsed(0); }, [i]);
  useEffect(() => {
    if (!open || !auto) return;
    const id = setInterval(() => {
      setElapsed((e) => {
        const n = e + 250;
        if (n >= AUTO_MS) {
          if (last) setAuto(false); else setI(useStore.getState().tourStep + 1);
          return 0;
        }
        return n;
      });
    }, 250);
    return () => clearInterval(id);
  }, [open, auto, last, setI]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && open && end();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, end]);

  if (!open || !step) return null;
  const Icon = step.icon;
  const cardTop = rect && rect.top + rect.height / 2 > window.innerHeight / 2;
  return (
    <>
      {rect && (
        <div aria-hidden="true" className="pointer-events-none fixed z-40 rounded-xl border-2 border-primary transition-all"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12, boxShadow: "0 0 0 9999px color-mix(in oklab, var(--color-foreground) 45%, transparent)" }} />
      )}
      <aside aria-labelledby="tour-title" aria-live="polite"
        className={`no-print fixed right-4 z-50 w-[min(400px,calc(100vw-2rem))] rounded-2xl border bg-card p-5 shadow-xl ${cardTop ? "top-20" : "bottom-4"}`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">Guided tour · Step {i + 1} of {TOUR_STEPS.length}</p>
          <Button variant="ghost" size="sm" onClick={end}><X className="size-4" aria-hidden="true" /> Skip tour</Button>
        </div>
        <h2 id="tour-title" className="mt-2 flex items-center gap-2 text-lg font-semibold"><Icon className="size-5 text-primary" aria-hidden="true" />{step.title}</h2>
        <p className="mt-2 text-muted-foreground">{step.body}</p>
        {auto && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true"><div className="h-full bg-primary" style={{ width: `${(elapsed / AUTO_MS) * 100}%` }} /></div>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={() => setAuto(!auto)}>
              {auto ? <><Pause className="size-4" aria-hidden="true" /> Pause</> : <><Play className="size-4" aria-hidden="true" /> Auto-play</>}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { setI(0); setAuto(true); }}><RotateCcw className="size-4" aria-hidden="true" /> Replay</Button>
          </div>
          <div className="flex gap-2">
            {i > 0 && <Button variant="outline" onClick={() => setI(i - 1)}>Back</Button>}
            <Button onClick={() => (last ? end() : setI(i + 1))}>{last ? "Finish" : "Next"}</Button>
          </div>
        </div>
      </aside>
    </>
  );
}

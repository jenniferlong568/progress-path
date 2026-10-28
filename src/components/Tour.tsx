import { useEffect, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { BarChart3, CalendarRange, ClipboardPlus, FileText, LayoutGrid, ListPlus, Pause, Play, Printer, RotateCcw, Target, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";

export const TOUR_STEPS = [
  { icon: LayoutGrid, path: "/", target: "status-legend", title: "Your caseload at a glance", body: "Pick the reporting period here — statuses use it. “At a glance” counts goals by status: On track, Slightly below, Critically below, Needs more data and Goal met. Each status has an ⓘ button that explains how it was calculated." },
  { icon: UserRound, path: "/", target: "student-s1", title: "Open student JM", body: "Students are shown by initials only. Click a card to open the student's profile." },
  { icon: Target, path: "/goal/s1g1", target: "objective-cards", title: "A goal and its objectives", body: "Each goal has short-term objectives. Each objective card shows its own status and a mini graph. The goal's overall status is at the top." },
  { icon: ListPlus, path: "/goal/s1g1", target: "add-objective", title: "Add an objective", body: "Click “+ Add objective” to add a step: description, measurement type, unit, baseline and target." },
  { icon: ClipboardPlus, path: "/goal/s1g1", target: "add-evidence-s1g1o1", title: "Add evidence to an objective", body: "Click “Add evidence”. The fields match what is measured: “correct out of trials” asks for correct responses and total trials and calculates the percent; “words per minute” asks for words per minute; a rubric asks for a score from 1 to 4. Every entry also has a description and where it's stored (a link or a note)." },
  { icon: BarChart3, path: "/goal/s1g1", target: "table-s1g1o1", title: "The new entry appears", body: "We added a sample result for you. It shows in the table and on the graph right away, and the status updates. (Tour data is removed when the tour ends.)", demo: true },
  { icon: Printer, path: "/goal/s1g1", target: "tracker-s1g1o1", title: "Printable tracker", body: "Need paper? “Print tracker” opens a black-and-white data sheet for this objective." },
  { icon: CalendarRange, path: "/settings", target: "periods", title: "Set reporting periods", body: "In Settings, create, rename or delete reporting periods like “Quarter 1”: choose each one's name, start date and end date. Reports and statuses use them." },
  { icon: FileText, path: "/goal/s1g1", target: "generate-statement", title: "Generate a progress statement", body: "Click “Generate progress statement”. It is written for families from your data (switch to the teacher version if you need it). Edit it, save it, then open the printable progress report — in English or Spanish." },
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
    if (pathname !== step.path) navigate({ to: step.path as "/" });
    if (step.demo && !useStore.getState().entries.some((e) => e.id === "tour-entry")) {
      useStore.getState().saveEntry({ id: undefined, objectiveId: "s1g1o1", date: todayISO(), value: 68, source: "Curriculum-based measure", description: "Tour sample: 1-minute timed reading", storedAt: "Paper folder in classroom, Unit 3 binder", notes: "" });
    }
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

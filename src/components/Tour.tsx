import { useEffect, useRef, useState } from "react";
import { BarChart3, ClipboardPlus, FileText, LayoutGrid, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

export const TOUR_STEPS = [
  {
    icon: LayoutGrid,
    title: "Your caseload at a glance",
    body: "The Caseload page shows every student as a card, with each goal's status in words and an icon. Search by name or filter by grade.",
  },
  {
    icon: UserPlus,
    title: "Add a student",
    body: "Click “Add student” on the Caseload page. You only need a name, grade and IEP dates. Then open the student to add their goals.",
  },
  {
    icon: ClipboardPlus,
    title: "Enter progress data",
    body: "Use the “+ Add data” button at the top of any page. Pick the student and goal, enter the result and where it came from, then Save.",
  },
  {
    icon: BarChart3,
    title: "See the graph and table",
    body: "Open a goal to see a graph with baseline and target lines. The table right below lists every entry — edit or delete from there.",
  },
  {
    icon: FileText,
    title: "Create a progress summary",
    body: "On a student's Reports tab, choose a reporting period and goals. GoalPost fills in summary text from your data — you review, edit and print.",
  },
];

export function Tour() {
  const open = useStore((s) => s.tourOpen);
  const setTour = useStore((s) => s.setTour);
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) {
      setI(0);
      setTimeout(() => ref.current?.focus(), 50);
    }
  }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && open && setTour(false, true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setTour]);
  if (!open) return null;
  const step = TOUR_STEPS[i];
  const Icon = step.icon;
  const last = i === TOUR_STEPS.length - 1;
  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-labelledby="tour-title"
      className="no-print fixed bottom-4 right-4 z-40 w-[min(380px,calc(100vw-2rem))] rounded-2xl border bg-card p-6 shadow-xl outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">
          Quick tour · Step {i + 1} of {TOUR_STEPS.length}
        </p>
        <Button variant="ghost" size="sm" onClick={() => setTour(false, true)}>
          <X className="size-4" aria-hidden="true" /> Skip tour
        </Button>
      </div>
      <div className="my-4 flex h-28 items-center justify-center rounded-xl bg-accent" aria-hidden="true">
        <Icon className="size-14 text-primary" strokeWidth={1.5} />
      </div>
      <h2 id="tour-title" className="text-lg font-semibold">
        {step.title}
      </h2>
      <p className="mt-2 text-muted-foreground" aria-live="polite">
        {step.body}
      </p>
      <div className="mt-5 flex items-center justify-between">
        <div className="flex gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((_, k) => (
            <span key={k} className={`h-2 rounded-full ${k === i ? "w-6 bg-primary" : "w-2 bg-border"}`} />
          ))}
        </div>
        <div className="flex gap-2">
          {i > 0 && (
            <Button variant="outline" onClick={() => setI(i - 1)}>
              Back
            </Button>
          )}
          <Button onClick={() => (last ? setTour(false, true) : setI(i + 1))}>{last ? "Finish" : "Next"}</Button>
        </div>
      </div>
    </aside>
  );
}

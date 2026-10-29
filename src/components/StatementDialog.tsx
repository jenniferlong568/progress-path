import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { FileText, Printer, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Field, NativeSelect } from "./Field";
import { StatusBadge } from "./StatusBadge";
import { useCurrentPeriod, useStore } from "@/lib/store";
import { fmtDate } from "@/lib/dates";
import { explainGoal, goalView } from "@/lib/stats";
import { goalStatement, type Version } from "@/lib/statement";
import { draftFor, withStatement } from "@/lib/reports";
import type { Goal } from "@/lib/types";

/** Generate, edit and save one goal's progress statement. */
export function StatementDialog({ goal, open, onClose }: { goal: Goal; open: boolean; onClose: () => void }) {
  const student = useStore((s) => s.students.find((x) => x.id === goal.studentId));
  const goals = useStore((s) => s.goals);
  const objectives = useStore((s) => s.objectives);
  const entries = useStore((s) => s.entries);
  const periods = useStore((s) => s.periods);
  const reports = useStore((s) => s.reports);
  const saveReport = useStore((s) => s.saveReport);
  const current = useCurrentPeriod();
  const navigate = useNavigate();
  const [periodId, setPeriodId] = useState(current.id);
  const [version, setVersion] = useState<Version>("family");
  const [text, setText] = useState("");
  const [fromSaved, setFromSaved] = useState(false);
  const period = periods.find((p) => p.id === periodId) ?? current;
  const range = { start: period.start, end: period.end };
  const view = useMemo(() => goalView(goal, objectives, entries, range), [goal, objectives, entries, range.start, range.end]); // eslint-disable-line react-hooks/exhaustive-deps
  const draft = student ? draftFor(reports, student.id, period.id) : undefined;
  const saved = draft?.sections.find((s) => s.goalId === goal.id);

  const generate = (v: Version) => (student ? goalStatement(student, view, range, { version: v, periodName: period.name }) : "");

  // Open with the saved statement for this period if there is one, otherwise generate it.
  useEffect(() => {
    if (!open) return;
    if (saved) {
      setVersion(saved.version ?? "family");
      setText(saved.summary);
      setFromSaved(true);
    } else {
      setVersion("family");
      setText(generate("family"));
      setFromSaved(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, periodId]);

  if (!student) return null;

  function changeVersion(v: Version) {
    setVersion(v);
    setText(generate(v));
    setFromSaved(false);
  }

  function save() {
    const r = withStatement(draft, student!, { goals, objectives, entries }, period, goal.id, text.trim(), version);
    saveReport(r);
    toast.success(`Statement saved to the ${period.name} progress report`);
    return r;
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl"><FileText className="size-5 text-primary" aria-hidden="true" /> Progress statement</DialogTitle>
          <DialogDescription>
            {student.initials} · {goal.area}: {goal.description}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="st-period" label="Reporting period">
            <NativeSelect id="st-period" value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
              {periods.map((p) => <option key={p.id} value={p.id}>{p.name} ({fmtDate(p.start)} – {fmtDate(p.end)})</option>)}
            </NativeSelect>
          </Field>
          <div className="space-y-1.5">
            <span id="st-version-label" className="block text-base font-medium">Written for</span>
            <ToggleGroup type="single" variant="outline" value={version} onValueChange={(v) => v && changeVersion(v as Version)} aria-labelledby="st-version-label">
              <ToggleGroupItem value="family" className="h-11 px-4">Families</ToggleGroupItem>
              <ToggleGroupItem value="teacher" className="h-11 px-4">Teachers (technical)</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Goal status: <StatusBadge status={view.status} explain={explainGoal(view)} />
        </div>
        <Field id="st-text" label="Statement (you can edit this)" hint={fromSaved ? "This is the version you saved. “Regenerate from data” starts again from the numbers." : "Filled in from recorded data with fixed templates — no AI. Review and edit before sharing."}>
          <Textarea id="st-text" rows={12} className="text-base leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <Button variant="ghost" onClick={() => { setText(generate(version)); setFromSaved(false); }}>
            <RotateCcw className="size-4" aria-hidden="true" /> Regenerate from data
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { save(); onClose(); }}><Save className="size-4" aria-hidden="true" /> Save statement</Button>
            <Button onClick={() => { const r = save(); onClose(); navigate({ to: "/report/$reportId", params: { reportId: r.id } }); }}>
              <Printer className="size-4" aria-hidden="true" /> Save &amp; open progress report
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

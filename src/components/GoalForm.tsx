import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "./Field";
import { useStore } from "@/lib/store";
import { GOAL_AREAS, METHOD_LABELS, RATING_LABELS, UNIT_EXAMPLES, type Goal, type Method, type Objective } from "@/lib/types";
import { addDaysISO, todayISO } from "@/lib/dates";

export function GoalForm({ open, onClose, studentId, goal, onCreated }: { open: boolean; onClose: () => void; studentId: string; goal?: Goal; onCreated?: (id: string) => void }) {
  const saveGoal = useStore((s) => s.saveGoal);
  const [f, setF] = useState({ area: "Reading", description: "", familyLanguage: "" });
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return;
    setErr("");
    setF(goal ? { area: goal.area, description: goal.description, familyLanguage: goal.familyLanguage ?? "" } : { area: "Reading", description: "", familyLanguage: "" });
  }, [open, goal]);

  function submit() {
    if (!f.description.trim()) return setErr("Describe the goal.");
    const id = saveGoal({ id: goal?.id, studentId, area: f.area, description: f.description.trim(), familyLanguage: f.familyLanguage.trim() });
    toast.success(goal ? "Goal updated" : "Goal added — now add its objectives");
    onClose();
    if (!goal) onCreated?.(id);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{goal ? "Edit goal" : "Add goal"}</DialogTitle>
          <DialogDescription>Copy the annual goal wording from the IEP. You'll add objectives (short-term steps) next.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field id="g-area" label="Goal area *">
            <NativeSelect id="g-area" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}>
              {GOAL_AREAS.map((a) => <option key={a}>{a}</option>)}
            </NativeSelect>
          </Field>
          <Field id="g-description" label="Goal description *" error={err}>
            <Textarea id="g-description" rows={3} className="text-base" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} aria-invalid={!!err} />
          </Field>
          <Field id="g-family" label="Family-friendly language (optional)" hint="Used in the family-friendly version of reports.">
            <Textarea id="g-family" rows={2} className="text-base" value={f.familyLanguage} onChange={(e) => setF({ ...f, familyLanguage: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">{goal ? "Save changes" : "Add goal"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ObjectiveForm({ open, onClose, goalId, objective }: { open: boolean; onClose: () => void; goalId: string; objective?: Objective }) {
  const save = useStore((s) => s.saveObjective);
  const blank = { description: "", method: "count" as Method, unit: "", baseline: "", baselineDate: todayISO(), target: "", targetDate: addDaysISO(todayISO(), 300), familyLanguage: "", bc: "", bt: "", tc: "", tt: "" };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    setErr({});
    setF(objective ? {
      ...blank, description: objective.description, method: objective.method, unit: objective.unit,
      baseline: objective.baseline?.toString() ?? "", baselineDate: objective.baselineDate,
      target: objective.target?.toString() ?? "", targetDate: objective.targetDate, familyLanguage: objective.familyLanguage ?? "",
    } : blank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, objective]);
  const set = (k: keyof typeof f, v: string) => setF((p) => {
    const n = { ...p, [k]: v };
    // Auto-calculate percentage from correct / total.
    if (n.method === "percentage") {
      if ((k === "bc" || k === "bt") && Number(n.bt) > 0 && n.bc !== "") n.baseline = String(Math.round((Number(n.bc) / Number(n.bt)) * 100));
      if ((k === "tc" || k === "tt") && Number(n.tt) > 0 && n.tc !== "") n.target = String(Math.round((Number(n.tc) / Number(n.tt)) * 100));
    }
    if (k === "method" && !objective) n.unit = v === "percentage" ? "% of trials" : v === "rating" ? "rating (1–4)" : v === "observation" ? "notes" : "";
    return n;
  });
  const numeric = f.method !== "observation";

  function submit() {
    const e: Record<string, string> = {};
    if (!f.description.trim()) e.description = "Describe the objective.";
    if (numeric && !f.unit.trim()) e.unit = "Enter the unit of measure.";
    if (numeric) {
      const lim = f.method === "percentage" ? [0, 100] : f.method === "rating" ? [1, 4] : [0, Infinity];
      for (const k of ["baseline", "target"] as const) {
        const n = Number(f[k]);
        if (f[k] === "" || isNaN(n)) e[k] = `Enter a ${k} value.`;
        else if (n < lim[0] || n > lim[1]) e[k] = lim[1] === Infinity ? "Must be 0 or more." : `Must be between ${lim[0]} and ${lim[1]}.`;
      }
    }
    if (f.targetDate <= f.baselineDate) e.targetDate = "Target date must be after the baseline date.";
    setErr(e);
    if (Object.keys(e).length) return;
    save({
      id: objective?.id, goalId, description: f.description.trim(), method: f.method, unit: numeric ? f.unit.trim() : "notes",
      baseline: numeric ? Number(f.baseline) : null, baselineDate: f.baselineDate,
      target: numeric ? Number(f.target) : null, targetDate: f.targetDate, familyLanguage: f.familyLanguage.trim(),
    });
    toast.success(objective ? "Objective updated" : "Objective added");
    onClose();
  }

  const unitLabel = f.unit ? ` (${f.unit})` : "";
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{objective ? "Edit objective" : "Add objective"}</DialogTitle>
          <DialogDescription>A short-term step toward the goal. Evidence is recorded for each objective.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field id="o-description" label="Objective description *" error={err.description}>
            <Textarea id="o-description" rows={2} className="text-base" value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!err.description} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="o-method" label="Measurement type *">
              <NativeSelect id="o-method" value={f.method} onChange={(e) => set("method", e.target.value)} disabled={!!objective}>
                {(Object.keys(METHOD_LABELS) as Method[]).map((m) => <option key={m} value={m}>{METHOD_LABELS[m]}</option>)}
              </NativeSelect>
            </Field>
            {numeric && (
              <Field id="o-unit" label="Unit of measure *" error={err.unit}>
                <Input id="o-unit" className="h-11 text-base" value={f.unit} placeholder={`e.g. ${UNIT_EXAMPLES[f.method]}`} onChange={(e) => set("unit", e.target.value)} aria-invalid={!!err.unit} />
              </Field>
            )}
          </div>
          {f.method === "rating" && <p className="text-sm text-muted-foreground">Scale: {Object.entries(RATING_LABELS).map(([k, v]) => `${k} = ${v}`).join(" · ")}</p>}
          {f.method === "percentage" && (
            <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 text-sm sm:grid-cols-2">
              <p className="sm:col-span-2 text-muted-foreground">Optional: enter correct / total and we'll calculate the percentage.</p>
              <div className="flex items-center gap-2"><span className="w-16">Baseline</span><Input aria-label="Baseline correct" type="number" className="h-9" value={f.bc} onChange={(e) => set("bc", e.target.value)} />/<Input aria-label="Baseline total" type="number" className="h-9" value={f.bt} onChange={(e) => set("bt", e.target.value)} /></div>
              <div className="flex items-center gap-2"><span className="w-16">Target</span><Input aria-label="Target correct" type="number" className="h-9" value={f.tc} onChange={(e) => set("tc", e.target.value)} />/<Input aria-label="Target total" type="number" className="h-9" value={f.tt} onChange={(e) => set("tt", e.target.value)} /></div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {numeric && (
              <Field id="o-baseline" label={`Baseline value${unitLabel} *`} error={err.baseline}>
                <Input id="o-baseline" type="number" className="h-11 text-base" value={f.baseline} onChange={(e) => set("baseline", e.target.value)} aria-invalid={!!err.baseline} />
              </Field>
            )}
            <Field id="o-bdate" label="Baseline date *">
              <Input id="o-bdate" type="date" className="h-11 text-base" value={f.baselineDate} onChange={(e) => set("baselineDate", e.target.value)} />
            </Field>
            {numeric && (
              <Field id="o-target" label={`Target value${unitLabel} *`} error={err.target}>
                <Input id="o-target" type="number" className="h-11 text-base" value={f.target} onChange={(e) => set("target", e.target.value)} aria-invalid={!!err.target} />
              </Field>
            )}
            <Field id="o-tdate" label="Target date *" error={err.targetDate}>
              <Input id="o-tdate" type="date" className="h-11 text-base" value={f.targetDate} onChange={(e) => set("targetDate", e.target.value)} />
            </Field>
          </div>
          <Field id="o-family" label="Family-friendly language (optional)">
            <Textarea id="o-family" rows={2} className="text-base" value={f.familyLanguage} onChange={(e) => set("familyLanguage", e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">{objective ? "Save changes" : "Add objective"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

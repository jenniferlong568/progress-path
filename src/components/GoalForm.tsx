import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "./Field";
import { useStore } from "@/lib/store";
import { GOAL_AREAS, METHOD_LABELS, type Goal, type Method } from "@/lib/types";
import { addDaysISO, todayISO } from "@/lib/dates";

export function GoalForm({ open, onClose, studentId, goal }: { open: boolean; onClose: () => void; studentId: string; goal?: Goal }) {
  const saveGoal = useStore((s) => s.saveGoal);
  const [f, setF] = useState({
    area: "Reading", description: "", method: "count" as Method, baseline: "", baselineDate: todayISO(),
    target: "", targetDate: addDaysISO(todayISO(), 300), plainLanguage: "",
  });
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    setErr({});
    if (goal)
      setF({
        area: goal.area, description: goal.description, method: goal.method,
        baseline: goal.baseline?.toString() ?? "", baselineDate: goal.baselineDate,
        target: goal.target?.toString() ?? "", targetDate: goal.targetDate, plainLanguage: goal.plainLanguage ?? "",
      });
    else setF((p) => ({ ...p, description: "", baseline: "", target: "", plainLanguage: "" }));
  }, [open, goal]);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const numeric = f.method !== "observation";

  function submit() {
    const e: Record<string, string> = {};
    if (!f.description.trim()) e.description = "Describe the goal.";
    if (numeric) {
      const lim = f.method === "percentage" ? [0, 100] : f.method === "rating" ? [1, 4] : [0, Infinity];
      for (const k of ["baseline", "target"] as const) {
        const n = Number(f[k]);
        if (f[k] === "" || isNaN(n)) e[k] = `Enter a ${k} value.`;
        else if (n < lim[0] || n > lim[1]) e[k] = `Must be between ${lim[0]} and ${lim[1] === Infinity ? "any number" : lim[1]}.`;
      }
    }
    if (f.targetDate <= f.baselineDate) e.targetDate = "Target date must be after the baseline date.";
    setErr(e);
    if (Object.keys(e).length) return;
    saveGoal({
      id: goal?.id, studentId, area: f.area, description: f.description.trim(), method: f.method,
      baseline: numeric ? Number(f.baseline) : null, baselineDate: f.baselineDate,
      target: numeric ? Number(f.target) : null, targetDate: f.targetDate, plainLanguage: f.plainLanguage.trim(),
    });
    toast.success(goal ? "Goal updated" : "Goal added");
    onClose();
  }

  const unit = f.method === "percentage" ? " (%)" : f.method === "rating" ? " (1–4)" : "";
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{goal ? "Edit goal" : "Add goal"}</DialogTitle>
          <DialogDescription>Copy the goal wording from the IEP.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="g-area" label="Goal area *">
              <NativeSelect id="g-area" value={f.area} onChange={(e) => set("area", e.target.value)}>
                {GOAL_AREAS.map((a) => <option key={a}>{a}</option>)}
              </NativeSelect>
            </Field>
            <Field id="g-method" label="How is it measured? *">
              <NativeSelect id="g-method" value={f.method} onChange={(e) => set("method", e.target.value)} disabled={!!goal}>
                {(Object.keys(METHOD_LABELS) as Method[]).map((m) => <option key={m} value={m}>{METHOD_LABELS[m]}</option>)}
              </NativeSelect>
            </Field>
          </div>
          <Field id="g-description" label="Goal description *" error={err.description}>
            <Textarea id="g-description" rows={3} className="text-base" value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!err.description} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            {numeric && (
              <Field id="g-baseline" label={`Baseline${unit} *`} hint="Where the student started" error={err.baseline}>
                <Input id="g-baseline" type="number" className="h-11 text-base" value={f.baseline} onChange={(e) => set("baseline", e.target.value)} aria-invalid={!!err.baseline} />
              </Field>
            )}
            <Field id="g-bdate" label="Baseline date *" hint={numeric ? " " : "When tracking started"}>
              <Input id="g-bdate" type="date" className="h-11 text-base" value={f.baselineDate} onChange={(e) => set("baselineDate", e.target.value)} />
            </Field>
            {numeric && (
              <Field id="g-target" label={`Target${unit} *`} hint="The goal to reach" error={err.target}>
                <Input id="g-target" type="number" className="h-11 text-base" value={f.target} onChange={(e) => set("target", e.target.value)} aria-invalid={!!err.target} />
              </Field>
            )}
            <Field id="g-tdate" label="Target date *" hint={numeric ? " " : undefined} error={err.targetDate}>
              <Input id="g-tdate" type="date" className="h-11 text-base" value={f.targetDate} onChange={(e) => set("targetDate", e.target.value)} />
            </Field>
          </div>
          <Field id="g-plain" label="Plain-language version (optional)" hint="Used in the family-friendly report.">
            <Textarea id="g-plain" rows={2} className="text-base" value={f.plainLanguage} onChange={(e) => set("plainLanguage", e.target.value)} />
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

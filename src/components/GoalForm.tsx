import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "./Field";
import { useStore } from "@/lib/store";
import {
  DEFAULT_UNITS, GOAL_AREAS, METHOD_LABELS, RUBRIC_LABELS, UNIT_EDITABLE, UNIT_EXAMPLES, isPercent,
  type Goal, type Method, type Objective,
} from "@/lib/types";
import { addDaysISO, todayISO } from "@/lib/dates";

const ES_HINT = "Used in the Spanish progress report. If empty, the English text is shown with a note.";
const FAMILY_HINT = "How you would explain this to a family, without jargon. Used in the family-friendly version of reports.";

/* ---------- Objective fields, shared by "Add goal" and "Add / edit objective" ---------- */

const blankObjective = () => ({
  description: "", method: "trials" as Method, unit: DEFAULT_UNITS.trials, baseline: "", baselineDate: todayISO(),
  target: "", targetDate: addDaysISO(todayISO(), 300), familyLanguage: "", familyLanguageEs: "", unitEs: "", bc: "", bt: "", tc: "", tt: "",
});
type ObjectiveDraft = ReturnType<typeof blankObjective>;

const draftFrom = (o: Objective): ObjectiveDraft => ({
  ...blankObjective(), description: o.description, method: o.method, unit: o.unit, baseline: String(o.baseline),
  baselineDate: o.baselineDate, target: String(o.target), targetDate: o.targetDate, familyLanguage: o.familyLanguage ?? "",
  familyLanguageEs: o.familyLanguageEs ?? "", unitEs: o.unitEs ?? "",
});

function updateDraft(p: ObjectiveDraft, k: keyof ObjectiveDraft, v: string): ObjectiveDraft {
  const n = { ...p, [k]: v };
  if (k === "method") n.unit = DEFAULT_UNITS[v as Method];
  // Auto-calculate the percentage from correct / total.
  if (isPercent(n.method)) {
    if ((k === "bc" || k === "bt") && Number(n.bt) > 0 && n.bc !== "") n.baseline = String(Math.round((Number(n.bc) / Number(n.bt)) * 100));
    if ((k === "tc" || k === "tt") && Number(n.tt) > 0 && n.tc !== "") n.target = String(Math.round((Number(n.tc) / Number(n.tt)) * 100));
  }
  return n;
}

function validateObjective(f: ObjectiveDraft, prefix = ""): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.description.trim()) e[prefix + "description"] = "Describe the objective.";
  if (!f.unit.trim()) e[prefix + "unit"] = "Enter the unit of measure.";
  const lim = isPercent(f.method) ? [0, 100] : f.method === "rubric" ? [1, 4] : [0, Infinity];
  for (const k of ["baseline", "target"] as const) {
    const n = Number(f[k]);
    if (f[k] === "" || isNaN(n)) e[prefix + k] = `Enter a ${k} value.`;
    else if (n < lim[0] || n > lim[1]) e[prefix + k] = lim[1] === Infinity ? "Must be 0 or more." : `Must be between ${lim[0]} and ${lim[1]}.`;
  }
  if (f.targetDate <= f.baselineDate) e[prefix + "targetDate"] = "Target date must be after the baseline date.";
  return e;
}

const toObjective = (f: ObjectiveDraft, goalId: string, id?: string): Omit<Objective, "id"> & { id?: string } => ({
  id, goalId, description: f.description.trim(), method: f.method, unit: f.unit.trim(),
  baseline: Number(f.baseline), baselineDate: f.baselineDate, target: Number(f.target), targetDate: f.targetDate,
  familyLanguage: f.familyLanguage.trim(), familyLanguageEs: f.familyLanguageEs.trim(),
  unitEs: UNIT_EDITABLE[f.method] ? f.unitEs.trim() : "",
});

function ObjectiveFields({ f, set, err, idp, lockMethod }: {
  f: ObjectiveDraft; set: (k: keyof ObjectiveDraft, v: string) => void; err: Record<string, string>; idp: string; lockMethod?: boolean;
}) {
  const unitLabel = f.unit ? ` (${f.unit})` : "";
  return (
    <>
      <Field id={`${idp}-description`} label="Objective description *" error={err[`${idp}-description`]}>
        <Textarea id={`${idp}-description`} rows={2} className="text-base" value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!err[`${idp}-description`]} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${idp}-method`} label="What is being measured? *" hint={lockMethod ? "Can't be changed once evidence may exist." : undefined}>
          <NativeSelect id={`${idp}-method`} value={f.method} onChange={(e) => set("method", e.target.value)} disabled={lockMethod}>
            {(Object.keys(METHOD_LABELS) as Method[]).map((m) => <option key={m} value={m}>{METHOD_LABELS[m]}</option>)}
          </NativeSelect>
        </Field>
        <Field id={`${idp}-unit`} label="Unit *" error={err[`${idp}-unit`]}>
          {UNIT_EDITABLE[f.method] ? (
            <Input id={`${idp}-unit`} className="h-11 text-base" value={f.unit} placeholder={`e.g. ${UNIT_EXAMPLES[f.method]}`} onChange={(e) => set("unit", e.target.value)} aria-invalid={!!err[`${idp}-unit`]} />
          ) : (
            <p id={`${idp}-unit`} className="flex h-11 items-center rounded-md border bg-muted/40 px-3 text-base">{f.unit}</p>
          )}
        </Field>
      </div>
      {f.method === "rubric" && <p className="text-sm text-muted-foreground">Rubric: {Object.entries(RUBRIC_LABELS).map(([k, v]) => `${k} = ${v}`).join(" · ")}</p>}
      {isPercent(f.method) && (
        <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 text-sm sm:grid-cols-2">
          <p className="text-muted-foreground sm:col-span-2">Optional: enter correct / total and we'll calculate the percentage.</p>
          <div className="flex items-center gap-2"><span className="w-16">Baseline</span><Input aria-label="Baseline correct" type="number" className="h-9" value={f.bc} onChange={(e) => set("bc", e.target.value)} />/<Input aria-label="Baseline total" type="number" className="h-9" value={f.bt} onChange={(e) => set("bt", e.target.value)} /></div>
          <div className="flex items-center gap-2"><span className="w-16">Target</span><Input aria-label="Target correct" type="number" className="h-9" value={f.tc} onChange={(e) => set("tc", e.target.value)} />/<Input aria-label="Target total" type="number" className="h-9" value={f.tt} onChange={(e) => set("tt", e.target.value)} /></div>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${idp}-baseline`} label={`Baseline value${unitLabel} *`} error={err[`${idp}-baseline`]}>
          <Input id={`${idp}-baseline`} type="number" className="h-11 text-base" value={f.baseline} onChange={(e) => set("baseline", e.target.value)} aria-invalid={!!err[`${idp}-baseline`]} />
        </Field>
        <Field id={`${idp}-bdate`} label="Baseline date *">
          <Input id={`${idp}-bdate`} type="date" className="h-11 text-base" value={f.baselineDate} onChange={(e) => set("baselineDate", e.target.value)} />
        </Field>
        <Field id={`${idp}-target`} label={`Target value${unitLabel} *`} error={err[`${idp}-target`]}>
          <Input id={`${idp}-target`} type="number" className="h-11 text-base" value={f.target} onChange={(e) => set("target", e.target.value)} aria-invalid={!!err[`${idp}-target`]} />
        </Field>
        <Field id={`${idp}-tdate`} label="Target date *" error={err[`${idp}-targetDate`]}>
          <Input id={`${idp}-tdate`} type="date" className="h-11 text-base" value={f.targetDate} onChange={(e) => set("targetDate", e.target.value)} />
        </Field>
      </div>
      <Field id={`${idp}-family`} label="Family-friendly language (optional)" hint={FAMILY_HINT}>
        <Textarea id={`${idp}-family`} rows={2} className="text-base" value={f.familyLanguage} onChange={(e) => set("familyLanguage", e.target.value)} />
      </Field>
      <fieldset className="space-y-3 rounded-lg border border-dashed p-3">
        <legend className="px-1 text-sm font-medium">For the Spanish progress report (optional)</legend>
        <Field id={`${idp}-family-es`} label="Spanish family-friendly language" hint={ES_HINT}>
          <Textarea id={`${idp}-family-es`} lang="es" rows={2} className="text-base" value={f.familyLanguageEs} onChange={(e) => set("familyLanguageEs", e.target.value)} />
        </Field>
        {UNIT_EDITABLE[f.method] && (
          <Field id={`${idp}-unit-es`} label="Unit in Spanish" hint="e.g. palabras correctas por minuto">
            <Input id={`${idp}-unit-es`} lang="es" className="h-11 text-base" value={f.unitEs} onChange={(e) => set("unitEs", e.target.value)} />
          </Field>
        )}
      </fieldset>
    </>
  );
}

/* ---------- Goal form ---------- */

export function GoalForm({ open, onClose, studentId, goal, onCreated }: { open: boolean; onClose: () => void; studentId: string; goal?: Goal; onCreated?: (id: string) => void }) {
  const saveGoal = useStore((s) => s.saveGoal);
  const saveObjective = useStore((s) => s.saveObjective);
  const [f, setF] = useState({ area: "Reading", description: "", familyLanguage: "", familyLanguageEs: "" });
  const [obj, setObj] = useState(blankObjective());
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    setErr({});
    setObj(blankObjective());
    setF(goal ? { area: goal.area, description: goal.description, familyLanguage: goal.familyLanguage ?? "", familyLanguageEs: goal.familyLanguageEs ?? "" } : { area: "Reading", description: "", familyLanguage: "", familyLanguageEs: "" });
  }, [open, goal]);

  function submit() {
    const e: Record<string, string> = goal ? {} : validateObjective(obj, "go-");
    if (!f.description.trim()) e.description = "Describe the goal.";
    setErr(e);
    if (Object.keys(e).length) return;
    const id = saveGoal({ id: goal?.id, studentId, area: f.area, description: f.description.trim(), familyLanguage: f.familyLanguage.trim(), familyLanguageEs: f.familyLanguageEs.trim() });
    if (!goal) saveObjective(toObjective(obj, id));
    toast.success(goal ? "Goal updated" : "Goal and first objective added");
    onClose();
    if (!goal) onCreated?.(id);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{goal ? "Edit goal" : "Add goal"}</DialogTitle>
          <DialogDescription>
            {goal ? "Change the goal wording." : "Copy the annual goal from the IEP, then add its first objective (a short-term step). You can add more objectives later."}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field id="g-area" label="Goal area *">
            <NativeSelect id="g-area" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}>
              {GOAL_AREAS.map((a) => <option key={a}>{a}</option>)}
            </NativeSelect>
          </Field>
          <Field id="g-description" label="Goal description *" error={err.description}>
            <Textarea id="g-description" rows={3} className="text-base" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} aria-invalid={!!err.description} />
          </Field>
          <Field id="g-family" label="Family-friendly language (optional)" hint={FAMILY_HINT}>
            <Textarea id="g-family" rows={2} className="text-base" value={f.familyLanguage} onChange={(e) => setF({ ...f, familyLanguage: e.target.value })} />
          </Field>
          <Field id="g-family-es" label="Spanish family-friendly language (optional)" hint={ES_HINT}>
            <Textarea id="g-family-es" lang="es" rows={2} className="text-base" value={f.familyLanguageEs} onChange={(e) => setF({ ...f, familyLanguageEs: e.target.value })} />
          </Field>
          {!goal && (
            <fieldset className="space-y-4 rounded-xl border p-4">
              <legend className="px-1 text-base font-semibold">First objective</legend>
              <ObjectiveFields f={obj} set={(k, v) => setObj((p) => updateDraft(p, k, v))} err={err} idp="go" />
            </fieldset>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">{goal ? "Save changes" : "Add goal"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Objective form ---------- */

export function ObjectiveForm({ open, onClose, goalId, objective }: { open: boolean; onClose: () => void; goalId: string; objective?: Objective }) {
  const save = useStore((s) => s.saveObjective);
  const [f, setF] = useState(blankObjective());
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    setErr({});
    setF(objective ? draftFrom(objective) : blankObjective());
  }, [open, objective]);

  function submit() {
    const e = validateObjective(f, "o-");
    setErr(e);
    if (Object.keys(e).length) return;
    save(toObjective(f, goalId, objective?.id));
    toast.success(objective ? "Objective updated" : "Objective added");
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{objective ? "Edit objective" : "Add objective"}</DialogTitle>
          <DialogDescription>A short-term step toward the goal. Evidence is recorded for each objective.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <ObjectiveFields f={f} set={(k, v) => setF((p) => updateDraft(p, k, v))} err={err} idp="o" lockMethod={!!objective} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">{objective ? "Save changes" : "Add objective"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

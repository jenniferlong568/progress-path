import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, NativeSelect } from "./Field";
import { useStore } from "@/lib/store";
import { METHOD_LABELS, RUBRIC_LABELS, SOURCES, type Source } from "@/lib/types";
import { resultHelp, resultLabel } from "@/lib/measure";
import { todayISO } from "@/lib/dates";

const blank = (studentId = "", goalId = "", objectiveId = "") => ({
  studentId, goalId, objectiveId, date: todayISO(), value: "", correct: "", total: "",
  source: "Teacher observation" as Source, description: "", storedAt: "", notes: "", private: false,
});
type Form = ReturnType<typeof blank>;

export function AddDataDialog() {
  const dlg = useStore((s) => s.dataDialog);
  const close = useStore((s) => s.closeData);
  const students = useStore((s) => s.students);
  const goals = useStore((s) => s.goals);
  const objectives = useStore((s) => s.objectives);
  const entries = useStore((s) => s.entries);
  const saveEntry = useStore((s) => s.saveEntry);
  const [f, setF] = useState<Form>(blank());
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!dlg.open) return;
    setErrors({});
    if (dlg.entryId) {
      const e = entries.find((x) => x.id === dlg.entryId);
      const o = objectives.find((x) => x.id === e?.objectiveId);
      const g = goals.find((x) => x.id === o?.goalId);
      if (e && o && g) {
        setF({
          ...blank(g.studentId, g.id, o.id), date: e.date,
          value: o.method === "trials" ? "" : String(e.value),
          correct: e.correct?.toString() ?? "", total: e.total?.toString() ?? "",
          source: e.source, description: e.description, storedAt: e.storedAt, notes: e.notes, private: !!e.private,
        });
        return;
      }
    }
    const o = objectives.find((x) => x.id === dlg.objectiveId);
    const gid = o?.goalId ?? dlg.goalId ?? "";
    const g = goals.find((x) => x.id === gid);
    const sid = g?.studentId ?? dlg.studentId ?? "";
    const gObjs = objectives.filter((x) => x.goalId === gid);
    setF(blank(sid, gid, o?.id ?? (gObjs.length === 1 ? gObjs[0].id : "")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dlg.open, dlg.entryId, dlg.goalId, dlg.studentId, dlg.objectiveId]);

  const studentGoals = goals.filter((g) => g.studentId === f.studentId);
  const goalObjs = objectives.filter((o) => o.goalId === f.goalId);
  const obj = objectives.find((o) => o.id === f.objectiveId);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const pct = f.correct !== "" && Number(f.total) > 0 ? Math.round((Number(f.correct) / Number(f.total)) * 100) : null;
  const num = (s: string) => s !== "" && !isNaN(Number(s)) && Number(s) >= 0;

  function validate() {
    const e: Record<string, string> = {};
    if (!f.studentId) e.studentId = "Choose a student.";
    if (!f.goalId) e.goalId = "Choose a goal.";
    if (!f.objectiveId) e.objectiveId = "Choose an objective.";
    if (!f.date) e.date = "Enter a date.";
    if (!f.description.trim()) e.description = "Describe the evidence.";
    if (obj) {
      const m = obj.method;
      if (m === "trials") {
        if (!(Number(f.total) > 0)) e.total = "Enter the total number of trials (more than 0).";
        if (!num(f.correct)) e.correct = "Enter the number of correct responses.";
        else if (Number(f.correct) > Number(f.total)) e.correct = "Correct responses can't be more than the total trials.";
      } else if (m === "rubric") {
        if (!["1", "2", "3", "4"].includes(f.value)) e.value = "Choose a rubric score from 1 to 4.";
      } else if (!num(f.value)) e.value = "Enter a number of 0 or more.";
      else if (m === "accuracy" && Number(f.value) > 100) e.value = "Percent accuracy can't be more than 100.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function save(another: boolean) {
    if (!validate() || !obj) return;
    const base = { id: dlg.entryId, objectiveId: obj.id, date: f.date, source: f.source, description: f.description.trim(), storedAt: f.storedAt.trim(), notes: f.notes.trim(), private: f.private };
    if (obj.method === "trials") saveEntry({ ...base, value: (Number(f.correct) / Number(f.total)) * 100, correct: Number(f.correct), total: Number(f.total) });
    else saveEntry({ ...base, value: Number(f.value) });
    const st = students.find((s) => s.id === f.studentId);
    toast.success(dlg.entryId ? "Entry updated" : "Evidence saved", { description: `${st?.initials} · ${obj.description.slice(0, 50)}` });
    if (another) setF((p) => ({ ...blank(p.studentId, p.goalId, p.objectiveId), date: p.date, source: p.source, storedAt: p.storedAt }));
    else close();
  }

  return (
    <Dialog open={dlg.open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{dlg.entryId ? "Edit evidence" : "Add evidence"}</DialogTitle>
          <DialogDescription>Record one result for one objective. Required fields are marked with *.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); save(false); }}>
          <Field id="dd-studentId" label="Student *" error={errors.studentId}>
            <NativeSelect id="dd-studentId" value={f.studentId} disabled={!!dlg.entryId} onChange={(e) => setF((p) => ({ ...p, studentId: e.target.value, goalId: "", objectiveId: "" }))}>
              <option value="">Choose a student…</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.initials} (Grade {s.grade})</option>)}
            </NativeSelect>
          </Field>
          <Field id="dd-goalId" label="Goal *" error={errors.goalId}>
            <NativeSelect id="dd-goalId" value={f.goalId} disabled={!f.studentId || !!dlg.entryId} onChange={(e) => { const os = objectives.filter((o) => o.goalId === e.target.value); setF((p) => ({ ...p, goalId: e.target.value, objectiveId: os.length === 1 ? os[0].id : "" })); }}>
              <option value="">{f.studentId ? "Choose a goal…" : "Choose a student first"}</option>
              {studentGoals.map((g) => <option key={g.id} value={g.id}>{g.area}: {g.description.slice(0, 60)}</option>)}
            </NativeSelect>
          </Field>
          <Field id="dd-objectiveId" label="Objective *" error={errors.objectiveId}>
            <NativeSelect id="dd-objectiveId" value={f.objectiveId} disabled={!f.goalId || !!dlg.entryId} onChange={(e) => setF((p) => ({ ...p, objectiveId: e.target.value, value: "" }))}>
              <option value="">{f.goalId ? "Choose an objective…" : "Choose a goal first"}</option>
              {goalObjs.map((o) => <option key={o.id} value={o.id}>{o.description.slice(0, 70)}</option>)}
            </NativeSelect>
          </Field>
          {obj && <p className="-mt-2 text-sm text-muted-foreground">Measured by: {METHOD_LABELS[obj.method]} · Unit: {obj.unit}</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="dd-date" label="Date *" error={errors.date}>
              <Input id="dd-date" type="date" className="h-11 text-base" value={f.date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            <Field id="dd-source" label="Evidence source *">
              <NativeSelect id="dd-source" value={f.source} onChange={(e) => set("source", e.target.value as Source)}>
                {SOURCES.map((s) => <option key={s}>{s}</option>)}
              </NativeSelect>
            </Field>
          </div>

          {obj && (
            <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
              {obj.method === "trials" ? (
                <div className="grid grid-cols-3 items-end gap-3">
                  <Field id="dd-correct" label="Correct responses *" error={errors.correct}><Input id="dd-correct" type="number" min={0} className="h-11 text-base" value={f.correct} onChange={(e) => set("correct", e.target.value)} /></Field>
                  <Field id="dd-total" label="Total trials *" error={errors.total}><Input id="dd-total" type="number" min={1} className="h-11 text-base" value={f.total} onChange={(e) => set("total", e.target.value)} /></Field>
                  <div className="pb-2" aria-live="polite"><span className="text-sm text-muted-foreground">Percent correct</span><p className="text-2xl font-semibold">{pct != null && pct <= 100 ? `${pct}%` : "—"}</p></div>
                </div>
              ) : obj.method === "rubric" ? (
                <fieldset className="space-y-2">
                  <legend className="text-base font-medium">{resultLabel(obj)} *</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[1, 2, 3, 4].map((n) => (
                      <label key={n} className="flex cursor-pointer items-center gap-2 rounded-md border bg-card p-3 has-[:checked]:border-primary has-[:checked]:bg-accent">
                        <input type="radio" name="rubric" value={n} checked={f.value === String(n)} onChange={() => set("value", String(n))} className="size-4" />
                        <span><strong>{n}</strong> – {RUBRIC_LABELS[n]}</span>
                      </label>
                    ))}
                  </div>
                  {errors.value && <p className="text-sm font-medium text-destructive" role="alert">{errors.value}</p>}
                </fieldset>
              ) : (
                <Field id="dd-value" label={`${resultLabel(obj)} *`} error={errors.value}>
                  <Input id="dd-value" type="number" min={0} max={obj.method === "accuracy" ? 100 : undefined} className="h-11 text-base" value={f.value} onChange={(e) => set("value", e.target.value)} />
                </Field>
              )}
              <p className="text-sm text-muted-foreground">{resultHelp(obj)}</p>
            </div>
          )}

          <Field id="dd-description" label="Description of evidence *" hint="What was done or collected, e.g. “1-minute timed reading”." error={errors.description}>
            <Input id="dd-description" className="h-11 text-base" value={f.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field id="dd-storedAt" label="Where it is stored" hint="Paste a link, or write a note like “Google Drive > Reading folder”.">
            <Input id="dd-storedAt" className="h-11 text-base" value={f.storedAt} onChange={(e) => set("storedAt", e.target.value)} />
          </Field>
          <Field id="dd-notes" label="Notes (optional)">
            <Textarea id="dd-notes" rows={2} className="text-base" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
          </Field>
          <div className="flex items-start gap-2">
            <Checkbox id="dd-private" checked={f.private} onCheckedChange={(c) => set("private", c === true)} className="mt-1" />
            <label htmlFor="dd-private" className="text-sm"><span className="font-medium">Keep notes private</span><span className="block text-muted-foreground">Hidden from read-only views.</span></label>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
            {!dlg.entryId && <Button type="button" variant="outline" onClick={() => save(true)}>Save & add another</Button>}
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

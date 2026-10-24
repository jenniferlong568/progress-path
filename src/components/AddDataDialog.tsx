import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, NativeSelect } from "./Field";
import { useStore } from "@/lib/store";
import { METHOD_LABELS, RATING_LABELS, SOURCES, type Source } from "@/lib/types";
import { todayISO } from "@/lib/dates";

interface Form {
  studentId: string;
  goalId: string;
  date: string;
  value: string;
  correct: string;
  total: string;
  text: string;
  source: Source;
  notes: string;
  private: boolean;
}

export function AddDataDialog() {
  const dlg = useStore((s) => s.dataDialog);
  const close = useStore((s) => s.closeData);
  const students = useStore((s) => s.students);
  const goals = useStore((s) => s.goals);
  const entries = useStore((s) => s.entries);
  const saveEntry = useStore((s) => s.saveEntry);

  const blank = (studentId = "", goalId = ""): Form => ({
    studentId,
    goalId,
    date: todayISO(),
    value: "",
    correct: "",
    total: "",
    text: "",
    source: "Teacher observation",
    notes: "",
    private: false,
  });
  const [f, setF] = useState<Form>(blank());
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!dlg.open) return;
    setErrors({});
    if (dlg.entryId) {
      const e = entries.find((x) => x.id === dlg.entryId);
      const g = goals.find((x) => x.id === e?.goalId);
      if (e && g) {
        setF({
          studentId: g.studentId,
          goalId: g.id,
          date: e.date,
          value: e.value != null && g.method !== "percentage" ? String(e.value) : "",
          correct: e.correct != null ? String(e.correct) : "",
          total: e.total != null ? String(e.total) : "",
          text: e.text ?? "",
          source: e.source,
          notes: e.notes,
          private: !!e.private,
        });
        return;
      }
    }
    const g = goals.find((x) => x.id === dlg.goalId);
    const sid = g?.studentId ?? dlg.studentId ?? "";
    const sGoals = goals.filter((x) => x.studentId === sid);
    setF(blank(sid, g?.id ?? (sGoals.length === 1 ? sGoals[0].id : "")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dlg.open, dlg.entryId, dlg.goalId, dlg.studentId]);

  const studentGoals = goals.filter((g) => g.studentId === f.studentId);
  const goal = goals.find((g) => g.id === f.goalId);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  const pct =
    f.correct !== "" && f.total !== "" && Number(f.total) > 0
      ? Math.round((Number(f.correct) / Number(f.total)) * 100)
      : null;

  function validate() {
    const e: Record<string, string> = {};
    if (!f.studentId) e.studentId = "Choose a student.";
    if (!f.goalId) e.goalId = "Choose a goal.";
    if (!f.date) e.date = "Enter a date.";
    if (goal) {
      if (goal.method === "count" && (f.value === "" || isNaN(Number(f.value)) || Number(f.value) < 0))
        e.value = "Enter a number of 0 or more.";
      if (goal.method === "rating" && !["1", "2", "3", "4"].includes(f.value)) e.value = "Choose a rating from 1 to 4.";
      if (goal.method === "percentage") {
        const c = Number(f.correct), t = Number(f.total);
        if (f.total === "" || !(t > 0)) e.total = "Enter the total number of trials (more than 0).";
        if (f.correct === "" || c < 0) e.correct = "Enter the number correct.";
        else if (t > 0 && c > t) e.correct = "Correct can't be more than the total.";
      }
      if (goal.method === "observation" && !f.text.trim()) e.text = "Describe what you observed.";
    }
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      setTimeout(() => document.getElementById(`dd-${first}`)?.focus(), 0);
    }
    return Object.keys(e).length === 0;
  }

  function save(another: boolean) {
    if (!validate() || !goal) return;
    const base = { goalId: goal.id, date: f.date, source: f.source, notes: f.notes.trim(), private: f.private };
    if (goal.method === "percentage") {
      const c = Number(f.correct), t = Number(f.total);
      saveEntry({ ...base, id: dlg.entryId, value: (c / t) * 100, correct: c, total: t });
    } else if (goal.method === "observation") {
      saveEntry({ ...base, id: dlg.entryId, value: null, text: f.text.trim() });
    } else {
      saveEntry({ ...base, id: dlg.entryId, value: Number(f.value) });
    }
    const st = students.find((s) => s.id === f.studentId);
    toast.success(dlg.entryId ? "Entry updated" : "Progress data saved", {
      description: `${st?.name} · ${goal.area}`,
    });
    if (another) {
      setF((p) => ({ ...blank(p.studentId, p.goalId), date: p.date, source: p.source }));
      setErrors({});
      setTimeout(() => document.getElementById(goal.method === "percentage" ? "dd-correct" : goal.method === "observation" ? "dd-text" : "dd-value")?.focus(), 0);
    } else close();
  }

  const err = (k: string) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `dd-${k}-error` } : {});

  return (
    <Dialog open={dlg.open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{dlg.entryId ? "Edit progress data" : "Add progress data"}</DialogTitle>
          <DialogDescription>Record one result for one goal. Required fields are marked with *.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save(false);
          }}
          noValidate
        >
          <Field id="dd-studentId" label="Student *" error={errors.studentId}>
            <NativeSelect
              id="dd-studentId"
              value={f.studentId}
              disabled={!!dlg.entryId}
              onChange={(e) => {
                const sg = goals.filter((g) => g.studentId === e.target.value);
                setF((p) => ({ ...p, studentId: e.target.value, goalId: sg.length === 1 ? sg[0].id : "" }));
              }}
              {...err("studentId")}
            >
              <option value="">Choose a student…</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Grade {s.grade})
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="dd-goalId" label="Goal *" error={errors.goalId}>
            <NativeSelect
              id="dd-goalId"
              value={f.goalId}
              disabled={!f.studentId || !!dlg.entryId}
              onChange={(e) => set("goalId", e.target.value)}
              {...err("goalId")}
            >
              <option value="">{f.studentId ? "Choose a goal…" : "Choose a student first"}</option>
              {studentGoals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.area}: {g.description.slice(0, 60)}
                  {g.description.length > 60 ? "…" : ""}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {goal && <p className="-mt-2 text-sm text-muted-foreground">Measured by: {METHOD_LABELS[goal.method]}</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="dd-date" label="Date *" error={errors.date}>
              <Input id="dd-date" type="date" className="h-11 text-base" value={f.date} onChange={(e) => set("date", e.target.value)} {...err("date")} />
            </Field>
            <Field id="dd-source" label="Evidence source *">
              <NativeSelect id="dd-source" value={f.source} onChange={(e) => set("source", e.target.value as Source)}>
                {SOURCES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          {goal?.method === "count" && (
            <Field id="dd-value" label="Result (count) *" error={errors.value}>
              <Input id="dd-value" type="number" inputMode="numeric" min={0} className="h-11 text-base" value={f.value} onChange={(e) => set("value", e.target.value)} {...err("value")} />
            </Field>
          )}
          {goal?.method === "percentage" && (
            <div className="grid grid-cols-3 items-end gap-3">
              <Field id="dd-correct" label="Correct *" error={errors.correct}>
                <Input id="dd-correct" type="number" min={0} className="h-11 text-base" value={f.correct} onChange={(e) => set("correct", e.target.value)} {...err("correct")} />
              </Field>
              <Field id="dd-total" label="Total trials *" error={errors.total}>
                <Input id="dd-total" type="number" min={1} className="h-11 text-base" value={f.total} onChange={(e) => set("total", e.target.value)} {...err("total")} />
              </Field>
              <div className="pb-2" aria-live="polite">
                <span className="text-sm text-muted-foreground">Percent</span>
                <p className="text-2xl font-semibold">{pct != null && pct <= 100 ? `${pct}%` : "—"}</p>
              </div>
            </div>
          )}
          {goal?.method === "rating" && (
            <fieldset className="space-y-2">
              <legend className="text-base font-medium">Rating *</legend>
              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3, 4].map((n) => (
                  <label
                    key={n}
                    className="flex cursor-pointer items-center gap-2 rounded-md border bg-card p-3 has-[:checked]:border-primary has-[:checked]:bg-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                  >
                    <input
                      type="radio"
                      name="rating"
                      id={n === 1 ? "dd-value" : undefined}
                      value={n}
                      checked={f.value === String(n)}
                      onChange={() => set("value", String(n))}
                      className="size-4 accent-[var(--color-primary)]"
                    />
                    <span>
                      <strong>{n}</strong> – {RATING_LABELS[n]}
                    </span>
                  </label>
                ))}
              </div>
              {errors.value && <p id="dd-value-error" className="text-sm font-medium text-destructive" role="alert">{errors.value}</p>}
            </fieldset>
          )}
          {goal?.method === "observation" && (
            <Field id="dd-text" label="What did you observe? *" error={errors.text}>
              <Textarea id="dd-text" rows={3} className="text-base" value={f.text} onChange={(e) => set("text", e.target.value)} {...err("text")} />
            </Field>
          )}

          <Field id="dd-notes" label="Notes (optional)">
            <Textarea id="dd-notes" rows={2} className="text-base" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
          </Field>
          <div className="flex items-start gap-2">
            <Checkbox id="dd-private" checked={f.private} onCheckedChange={(c) => set("private", c === true)} className="mt-1" />
            <label htmlFor="dd-private" className="text-sm">
              <span className="font-medium">Keep notes private</span>
              <span className="block text-muted-foreground">Private notes are hidden from shared read-only views.</span>
            </label>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            {!dlg.entryId && (
              <Button type="button" variant="outline" onClick={() => save(true)}>
                Save & add another
              </Button>
            )}
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

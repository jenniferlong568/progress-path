import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "./Field";
import { useStore } from "@/lib/store";
import { addDaysISO, todayISO } from "@/lib/dates";
import type { Student } from "@/lib/types";

/** Students are identified by exactly two letters, never a name. */
export const INITIALS_RULE = /^[A-Z]{2}$/;

/** Add a student, or edit one when `student` is given. */
export function StudentForm({ open, onClose, student, onCreated }: { open: boolean; onClose: () => void; student?: Student; onCreated?: (id: string) => void }) {
  const addStudent = useStore((s) => s.addStudent);
  const updateStudent = useStore((s) => s.updateStudent);
  const blank = { initials: "", grade: "3", start: todayISO(), review: addDaysISO(todayISO(), 365), caseManager: "Ms. Rivera" };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    setErr({});
    setF(student ? { initials: student.initials, grade: String(student.grade), start: student.iepStart, review: student.iepReview, caseManager: student.caseManager } : blank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, student]);

  function submit() {
    const e: Record<string, string> = {};
    const ini = f.initials.trim().toUpperCase();
    if (!INITIALS_RULE.test(ini)) e.initials = "Enter exactly two letters (initials only, no names), e.g. SP.";
    if (!f.start) e.start = "Enter the IEP start date.";
    if (!f.review) e.review = "Enter the IEP review date.";
    else if (f.start && f.review <= f.start) e.review = "Review date must be after the start date.";
    setErr(e);
    if (Object.keys(e).length) return;
    const data = { initials: ini, grade: Number(f.grade), iepStart: f.start, iepReview: f.review, caseManager: f.caseManager.trim() };
    if (student) {
      updateStudent(student.id, data);
      toast.success(`${ini} updated`);
      onClose();
    } else {
      const id = addStudent({ ...data, sharedWith: [] });
      toast.success(`${ini} added to your caseload`);
      onClose();
      onCreated?.(id);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl">{student ? "Edit student" : "Add student"}</DialogTitle>
          <DialogDescription>Students are shown by two-letter initials only, to protect privacy.{student ? "" : " You can add goals next."}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field id="st-initials" label="Initials (2 letters) *" error={err.initials}>
            <Input id="st-initials" maxLength={2} autoComplete="off" className="h-11 text-base uppercase" value={f.initials}
              onChange={(e) => setF({ ...f, initials: e.target.value.replace(/[^A-Za-z]/g, "") })} aria-invalid={!!err.initials} placeholder="e.g. SP" />
          </Field>
          <Field id="st-grade" label="Grade *">
            <NativeSelect id="st-grade" value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })}>
              {["K", 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                <option key={g} value={g === "K" ? 0 : g}>{g === "K" ? "Kindergarten" : `Grade ${g}`}</option>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="st-start" label="IEP start date *" error={err.start}>
              <Input id="st-start" type="date" className="h-11 text-base" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </Field>
            <Field id="st-review" label="IEP review date *" error={err.review}>
              <Input id="st-review" type="date" className="h-11 text-base" value={f.review} onChange={(e) => setF({ ...f, review: e.target.value })} aria-invalid={!!err.review} />
            </Field>
          </div>
          <Field id="st-cm" label="Case manager">
            <Input id="st-cm" className="h-11 text-base" value={f.caseManager} onChange={(e) => setF({ ...f, caseManager: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">{student ? "Save changes" : "Add student"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

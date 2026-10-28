import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore, visibleStudents } from "@/lib/store";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Progress Path" },
      { name: "description", content: "Reporting periods, demo roles and sample data for Progress Path." },
      { property: "og:title", content: "Settings — Progress Path" },
      { property: "og:description", content: "Reporting periods, demo roles and sample data for Progress Path." },
    ],
  }),
  component: Settings,
});

function Settings() {
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const students = useStore((s) => s.students);
  const reset = useStore((s) => s.resetDemo);
  const visible = visibleStudents(students, role);
  const migrationNote = useStore((s) => s.migrationNote);
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold">Settings</h1>
      <Periods />
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Viewing as</h2>
        <p className="mt-1 text-muted-foreground">Demo only: preview what other educators would see. Gen ed teachers and service providers see only the sample students assigned to them, and can't edit.</p>
        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Role</legend>
          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-accent">
              <input type="radio" name="role" checked={role === r} onChange={() => { setRole(r); toast.success(`Now viewing as ${ROLE_LABELS[r]}`); }} className="size-4 accent-[var(--color-primary)]" />
              <span className="font-medium">{ROLE_LABELS[r]}</span>
              {r === "case_manager" && <span className="text-sm text-muted-foreground">(full access)</span>}
            </label>
          ))}
        </fieldset>
        <p className="mt-3 text-sm" aria-live="polite">
          {visible.length} of {students.length} students visible: {visible.map((s) => s.initials).join(", ") || "none"}
        </p>
      </section>
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Demo data</h2>
        <p className="mt-1 text-muted-foreground">Your changes are saved in this browser only. Resetting brings back the original fictional students.</p>
        {migrationNote && <p className="mt-3 rounded-lg border bg-muted/40 p-3 text-sm">{migrationNote}</p>}
        <Button variant="outline" className="mt-4" onClick={() => { if (confirm("Reset all demo data? Your changes will be lost.")) { reset(); toast.success("Demo data reset"); } }}>
          Reset demo data
        </Button>
      </section>
    </div>
  );
}

function Periods() {
  const periods = useStore((s) => s.periods);
  const currentId = useStore((s) => s.currentPeriodId);
  const savePeriod = useStore((s) => s.savePeriod);
  const deletePeriod = useStore((s) => s.deletePeriod);
  const setCurrent = useStore((s) => s.setCurrentPeriod);
  const [draft, setDraft] = useState({ name: "", start: "", end: "" });
  const [err, setErr] = useState("");

  function add() {
    if (!draft.name.trim() || !draft.start || !draft.end) return setErr("Enter a name, start date and end date.");
    if (draft.end <= draft.start) return setErr("End date must be after the start date.");
    setErr("");
    savePeriod({ name: draft.name.trim(), start: draft.start, end: draft.end });
    setDraft({ name: "", start: "", end: "" });
    toast.success("Reporting period added");
  }

  return (
    <section className="rounded-2xl border bg-card p-6" data-tour="periods" aria-labelledby="periods-h">
      <h2 id="periods-h" className="text-xl font-semibold">Reporting periods</h2>
      <p className="mt-1 text-muted-foreground">Choose the name, start date and end date of each period (default: Quarter 1–4). Statuses and reports use the period marked Current. These settings are saved for your class in this browser.</p>
      <ul className="mt-4 space-y-3">
        {periods.map((p) => (
          <li key={p.id} className="grid items-end gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_10rem_10rem_auto]">
            <div>
              <label htmlFor={`pn-${p.id}`} className="mb-1 block text-sm font-medium">Name</label>
              <Input id={`pn-${p.id}`} className="h-10" value={p.name} onChange={(e) => savePeriod({ ...p, name: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`ps-${p.id}`} className="mb-1 block text-sm font-medium">Start</label>
              <Input id={`ps-${p.id}`} type="date" className="h-10" value={p.start} onChange={(e) => savePeriod({ ...p, start: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`pe-${p.id}`} className="mb-1 block text-sm font-medium">End</label>
              <Input id={`pe-${p.id}`} type="date" className="h-10" value={p.end} onChange={(e) => savePeriod({ ...p, end: e.target.value })} />
            </div>
            <div className="flex items-center gap-1">
              {p.id === currentId ? (
                <span className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground">Current</span>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setCurrent(p.id)}>Make current</Button>
              )}
              <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} disabled={periods.length <= 1}
                onClick={() => { if (confirm(`Delete ${p.name}?`)) { deletePeriod(p.id); toast.success("Period deleted"); } }}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <form className="mt-4 grid items-end gap-3 rounded-lg border border-dashed p-3 sm:grid-cols-[1fr_10rem_10rem_auto]" noValidate onSubmit={(e) => { e.preventDefault(); add(); }}>
        <div>
          <label htmlFor="np-name" className="mb-1 block text-sm font-medium">New period name</label>
          <Input id="np-name" className="h-10" placeholder="e.g. Summer session" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div>
          <label htmlFor="np-start" className="mb-1 block text-sm font-medium">Start</label>
          <Input id="np-start" type="date" className="h-10" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
        </div>
        <div>
          <label htmlFor="np-end" className="mb-1 block text-sm font-medium">End</label>
          <Input id="np-end" type="date" className="h-10" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
        </div>
        <Button type="submit"><Plus className="size-4" aria-hidden="true" /> Add</Button>
      </form>
      {err && <p className="mt-2 text-sm font-medium text-destructive" role="alert">{err}</p>}
    </section>
  );
}

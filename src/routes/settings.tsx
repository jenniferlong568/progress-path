import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { useStore, visibleStudents } from "@/lib/store";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — GoalPost" },
      { name: "description", content: "Switch demo roles and reset GoalPost sample data." },
      { property: "og:title", content: "Settings — GoalPost" },
      { property: "og:description", content: "Switch demo roles and reset GoalPost sample data." },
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
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold">Settings</h1>
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Viewing as</h2>
        <p className="mt-1 text-muted-foreground">Demo only: see what other educators see. Gen ed teachers and service providers only see students shared with them, and can't edit.</p>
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
          {visible.length} of {students.length} students visible: {visible.map((s) => s.name).join(", ") || "none"}
        </p>
      </section>
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Demo data</h2>
        <p className="mt-1 text-muted-foreground">Your changes are saved in this browser only. Resetting brings back the original fictional students.</p>
        <Button variant="outline" className="mt-4" onClick={() => { if (confirm("Reset all demo data? Your changes will be lost.")) { reset(); toast.success("Demo data reset"); } }}>
          Reset demo data
        </Button>
      </section>
    </div>
  );
}

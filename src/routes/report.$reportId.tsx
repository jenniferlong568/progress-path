import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Printer, Save } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { fmtDate, todayISO } from "@/lib/dates";
import { formatEntryValue, fmtNum, goalStatement, goalView, inRange } from "@/lib/stats";
import type { Report } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Crumbs } from "@/components/Crumbs";
import { Field, NativeSelect } from "@/components/Field";
import { GoalChart } from "@/components/GoalChart";
import { StatusBadge } from "@/components/StatusBadge";

export const Route = createFileRoute("/report/$reportId")({
  head: () => ({
    meta: [
      { title: "Progress report — Progress Path" },
      { name: "description", content: "Build, edit and print an IEP progress report from recorded data." },
      { property: "og:title", content: "Progress report — Progress Path" },
      { property: "og:description", content: "Build, edit and print an IEP progress report from recorded data." },
    ],
  }),
  component: ReportPage,
});

function ReportPage() {
  const { reportId } = Route.useParams();
  const stored = useStore((s) => s.reports.find((r) => r.id === reportId));
  const students = useStore((s) => s.students);
  const goalsAll = useStore((s) => s.goals);
  const objectives = useStore((s) => s.objectives);
  const entries = useStore((s) => s.entries);
  const periods = useStore((s) => s.periods);
  const saveReport = useStore((s) => s.saveReport);
  const [r, setR] = useState<Report | undefined>(stored);
  const [step, setStep] = useState(stored?.sections.length ? 3 : 1);
  if (!r && stored) setR(stored);
  if (!r) return <p className="py-20 text-center">Report not found. <Link to="/" className="text-primary underline">Back to caseload</Link></p>;
  const student = students.find((s) => s.id === r.studentId);
  if (!student) return <p className="py-20 text-center">Student not found. <Link to="/" className="text-primary underline">Back to caseload</Link></p>;
  const goals = goalsAll.filter((g) => g.studentId === r.studentId);
  const chosen = goals.filter((g) => r.goalIds.includes(g.id));
  const range = { start: r.start, end: r.end };
  const viewOf = (id: string) => goalView(goals.find((g) => g.id === id)!, objectives, entries, range);

  const build = (rep: Report, ff = rep.familyFriendly) =>
    rep.goalIds.filter((id) => goals.some((g) => g.id === id)).map((id) => {
      const old = rep.sections.find((s) => s.goalId === id);
      const v = goalView(goals.find((g) => g.id === id)!, objectives, entries, { start: rep.start, end: rep.end });
      return { goalId: id, summary: goalStatement(student, v.objectives, { start: rep.start, end: rep.end }, ff), comments: old?.comments ?? "" };
    });
  const save = (status: Report["status"] = r.status) => {
    const next = { ...r, status, updatedAt: todayISO() };
    setR(next);
    saveReport(next);
    toast.success(status === "final" ? "Report saved as final" : "Draft saved");
  };

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.initials, to: "/student/$studentId", params: { studentId: student.id } }, { label: r.title }]} />
      <ol className="no-print mb-6 flex flex-wrap gap-2" aria-label="Steps">
        {["Period & goals", "Review data", "Edit & print"].map((t, i) => (
          <li key={t}>
            <button onClick={() => (i + 1 < step || r.goalIds.length) && setStep(i + 1)} aria-current={step === i + 1 ? "step" : undefined}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium ${step === i + 1 ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
              {i + 1}. {t}
            </button>
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section className="space-y-5 rounded-2xl border bg-card p-6">
          <h1 className="text-2xl font-bold">Choose reporting period and goals</h1>
          <Field id="r-title" label="Report title"><Input id="r-title" className="h-11 text-base" value={r.title} onChange={(e) => setR({ ...r, title: e.target.value })} /></Field>
          <Field id="r-period" label="Reporting period" hint="Edit the list of periods in Settings.">
            <NativeSelect id="r-period" value={r.periodId} onChange={(e) => {
              const p = periods.find((x) => x.id === e.target.value);
              setR(p ? { ...r, periodId: p.id, start: p.start, end: p.end } : { ...r, periodId: "custom" });
            }}>
              {periods.map((p) => <option key={p.id} value={p.id}>{p.name} ({fmtDate(p.start)} – {fmtDate(p.end)})</option>)}
              <option value="custom">Custom dates</option>
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="r-start" label="Start date"><Input id="r-start" type="date" className="h-11 text-base" value={r.start} onChange={(e) => setR({ ...r, start: e.target.value, periodId: "custom" })} /></Field>
            <Field id="r-end" label="End date"><Input id="r-end" type="date" className="h-11 text-base" value={r.end} onChange={(e) => setR({ ...r, end: e.target.value, periodId: "custom" })} /></Field>
          </div>
          <fieldset className="space-y-2">
            <legend className="font-medium">Goals to include</legend>
            {goals.map((g) => (
              <label key={g.id} className="flex items-start gap-3 rounded-lg border p-3">
                <Checkbox className="mt-1" checked={r.goalIds.includes(g.id)} onCheckedChange={(c) => setR({ ...r, goalIds: c === true ? [...r.goalIds, g.id] : r.goalIds.filter((x) => x !== g.id) })} />
                <span><strong>{g.area}:</strong> {g.description}</span>
              </label>
            ))}
          </fieldset>
          {r.end < r.start && <p className="font-medium text-destructive" role="alert">End date must be after the start date.</p>}
          <Button size="lg" disabled={!r.goalIds.length || r.end < r.start} onClick={() => { saveReport(r); setStep(2); }}>Next: review data</Button>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">Review data · {fmtDate(r.start)} – {fmtDate(r.end)}</h1>
          {chosen.map((g) => {
            const v = viewOf(g.id);
            return (
              <article key={g.id} className="space-y-4 rounded-2xl border bg-card p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{g.area}: {g.description}</h2>
                  <StatusBadge status={v.status} />
                </div>
                {v.objectives.map(({ o, entries: oe, status }) => {
                  const inP = inRange(oe, range);
                  const vals = inP.filter((e) => e.value != null).map((e) => e.value as number);
                  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
                  const stats: [string, string][] = o.method === "observation"
                    ? [["Observations", String(inP.length)], ["Most recent", inP.at(-1)?.text ?? "—"]]
                    : [["Baseline", fmtNum(o, o.baseline)], ["Target", fmtNum(o, o.target)], ["Data points", String(vals.length)],
                      ["First", inP[0] ? formatEntryValue(o, inP[0]) : "—"], ["Most recent", inP.at(-1) ? formatEntryValue(o, inP.at(-1)!) : "—"], ["Average", fmtNum(o, avg)]];
                  return (
                    <div key={o.id} className="rounded-xl border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-medium">{o.description}</h3>
                        <StatusBadge status={status} />
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-6">
                        {stats.map(([k, val]) => <div key={k} className={o.method === "observation" && k === "Most recent" ? "col-span-2 sm:col-span-5" : ""}><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{val}</dd></div>)}
                      </dl>
                      {o.method !== "observation" && <div className="mt-3"><GoalChart goal={o} entries={inP} height={170} compact /></div>}
                    </div>
                  );
                })}
              </article>
            );
          })}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
            <Button size="lg" onClick={() => { const next = { ...r, sections: build(r) }; setR(next); saveReport(next); setStep(3); }}>Next: write statements</Button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-accent/50 p-4">
            <label className="flex items-center gap-3">
              <Switch checked={r.familyFriendly} onCheckedChange={(ff) => setR({ ...r, familyFriendly: ff, sections: build(r, ff) })} />
              <span><strong>Family-friendly version</strong> <span className="block text-sm text-muted-foreground">Plain language and larger text. Rewrites the statement text.</span></span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setR({ ...r, sections: build(r) })}>Refill from data</Button>
              <Button variant="outline" onClick={() => save("draft")}><Save className="size-4" aria-hidden="true" /> Save draft</Button>
              <Button variant="outline" onClick={() => save("final")}>Mark final</Button>
              <Button onClick={() => { saveReport({ ...r, updatedAt: todayISO() }); window.print(); }}><Printer className="size-4" aria-hidden="true" /> Print / Save as PDF</Button>
            </div>
          </div>
          <p className="no-print text-sm text-muted-foreground">Statement text is filled in from recorded data only, using a fixed template — no AI. Please review and edit before sharing.</p>
          <article className={`space-y-6 ${r.familyFriendly ? "text-lg" : ""}`}>
            <header className="rounded-2xl border bg-card p-6 print-plain">
              <h1 className="text-2xl font-bold">{r.familyFriendly ? `${student.initials}'s progress report` : r.title}</h1>
              <p className="text-muted-foreground">{student.initials} · Grade {student.grade} · {fmtDate(r.start)} – {fmtDate(r.end)} · Case manager: {student.caseManager}</p>
            </header>
            {r.sections.map((sec, i) => {
              const g = goals.find((x) => x.id === sec.goalId);
              if (!g) return null;
              const upd = (k: "summary" | "comments", val: string) => setR({ ...r, sections: r.sections.map((s, j) => (j === i ? { ...s, [k]: val } : s)) });
              return (
                <section key={g.id} className={`print-avoid rounded-2xl border bg-card p-6 print-plain ${i > 0 ? "print-break" : ""}`}>
                  <p className="print-only mb-2 text-sm">{student.initials} · {fmtDate(todayISO())}</p>
                  <h2 className="text-xl font-semibold">{g.area}</h2>
                  <p className="mt-1">{r.familyFriendly && g.familyLanguage ? g.familyLanguage : g.description}</p>
                  <Field id={`sum-${i}`} label="Progress statement" className="mt-4">
                    <Textarea id={`sum-${i}`} rows={8} className="no-print text-base" value={sec.summary} onChange={(e) => upd("summary", e.target.value)} />
                  </Field>
                  <p className="print-only whitespace-pre-line">{sec.summary}</p>
                  <Field id={`com-${i}`} label="Teacher comments" className="mt-4">
                    <Textarea id={`com-${i}`} rows={3} className="no-print text-base" value={sec.comments} onChange={(e) => upd("comments", e.target.value)} />
                  </Field>
                  <p className="print-only">{sec.comments || "—"}</p>
                </section>
              );
            })}
          </article>
        </section>
      )}
    </div>
  );
}

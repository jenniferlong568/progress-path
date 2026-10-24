import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Printer, Save } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { fmtDate, periodPresets, todayISO } from "@/lib/dates";
import { formatNumber, formatValue, periodStats, summaryTemplate } from "@/lib/stats";
import type { Report } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Crumbs } from "@/components/Crumbs";
import { Field, NativeSelect } from "@/components/Field";
import { GoalChart } from "@/components/GoalChart";

export const Route = createFileRoute("/report/$reportId")({
  head: () => ({
    meta: [
      { title: "Progress summary — GoalPost" },
      { name: "description", content: "Build, edit and print an IEP progress summary from recorded data." },
      { property: "og:title", content: "Progress summary — GoalPost" },
      { property: "og:description", content: "Build, edit and print an IEP progress summary from recorded data." },
    ],
  }),
  component: ReportPage,
});

function ReportPage() {
  const { reportId } = Route.useParams();
  const stored = useStore((s) => s.reports.find((r) => r.id === reportId));
  const students = useStore((s) => s.students);
  const goalsAll = useStore((s) => s.goals);
  const entries = useStore((s) => s.entries);
  const saveReport = useStore((s) => s.saveReport);
  const [r, setR] = useState<Report | undefined>(stored);
  const [step, setStep] = useState(stored?.sections.length ? 3 : 1);
  if (!r && stored) setR(stored);
  if (!r) return <p className="py-20 text-center">Summary not found. <Link to="/" className="text-primary underline">Back to caseload</Link></p>;
  const student = students.find((s) => s.id === r.studentId)!;
  const goals = goalsAll.filter((g) => g.studentId === r.studentId);
  const chosen = goals.filter((g) => r.goalIds.includes(g.id));
  const ge = (id: string) => entries.filter((e) => e.goalId === id);
  const presets = periodPresets();

  const build = (rep: Report, ff = rep.familyFriendly) =>
    rep.goalIds.map((id) => {
      const g = goals.find((x) => x.id === id)!;
      const old = rep.sections.find((s) => s.goalId === id);
      return { goalId: id, summary: summaryTemplate(student, g, ge(id), rep.start, rep.end, ff), comments: old?.comments ?? "" };
    });
  const save = (status: Report["status"] = r.status) => {
    const next = { ...r, status, updatedAt: todayISO() };
    setR(next);
    saveReport(next);
    toast.success(status === "final" ? "Summary saved as final" : "Draft saved");
  };

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.name, to: "/student/$studentId", params: { studentId: student.id } }, { label: r.title }]} />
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
          <Field id="r-title" label="Summary title"><Input id="r-title" className="h-11 text-base" value={r.title} onChange={(e) => setR({ ...r, title: e.target.value })} /></Field>
          <Field id="r-preset" label="Reporting period">
            <NativeSelect id="r-preset" value={r.periodLabel} onChange={(e) => {
              const p = presets.find((x) => x.label === e.target.value);
              setR(p ? { ...r, periodLabel: p.label, start: p.start, end: p.end } : { ...r, periodLabel: "Custom" });
            }}>
              {presets.map((p) => <option key={p.label} value={p.label}>{p.label} ({fmtDate(p.start)} – {fmtDate(p.end)})</option>)}
              <option value="Custom">Custom dates</option>
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="r-start" label="Start date"><Input id="r-start" type="date" className="h-11 text-base" value={r.start} onChange={(e) => setR({ ...r, start: e.target.value, periodLabel: "Custom" })} /></Field>
            <Field id="r-end" label="End date"><Input id="r-end" type="date" className="h-11 text-base" value={r.end} onChange={(e) => setR({ ...r, end: e.target.value, periodLabel: "Custom" })} /></Field>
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
          <Button size="lg" disabled={!r.goalIds.length || r.end < r.start} onClick={() => setStep(2)}>Next: review data</Button>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">Review data · {fmtDate(r.start)} – {fmtDate(r.end)}</h1>
          {chosen.map((g) => {
            const inP = ge(g.id).filter((e) => e.date >= r.start && e.date <= r.end);
            const st = periodStats(ge(g.id), r.start, r.end);
            return (
              <article key={g.id} className="rounded-2xl border bg-card p-5">
                <h2 className="font-semibold">{g.area}: {g.description}</h2>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-6">
                  {[["Baseline", formatNumber(g, g.baseline)], ["Target", formatNumber(g, g.target)], ["Data points", String(st.count)],
                    ["First", st.first ? formatValue(g, st.first) : "—"], ["Most recent", st.last ? formatValue(g, st.last) : "—"], ["Average", formatNumber(g, st.avg)]]
                    .map(([k, v]) => <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{g.method === "observation" && k !== "Data points" ? (k === "Most recent" ? v : "—") : v}</dd></div>)}
                </dl>
                {g.method !== "observation" && <div className="mt-3"><GoalChart goal={g} entries={inP} height={180} compact /></div>}
              </article>
            );
          })}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
            <Button size="lg" onClick={() => { const next = { ...r, sections: build(r) }; setR(next); saveReport(next); setStep(3); }}>Next: write summary</Button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-accent/50 p-4">
            <label className="flex items-center gap-3">
              <Switch checked={r.familyFriendly} onCheckedChange={(ff) => setR({ ...r, familyFriendly: ff, sections: build(r, ff) })} />
              <span><strong>Family-friendly version</strong> <span className="block text-sm text-muted-foreground">Plain language and larger text. Rewrites the summary text.</span></span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setR({ ...r, sections: build(r) })}>Refill from data</Button>
              <Button variant="outline" onClick={() => save("draft")}><Save className="size-4" aria-hidden="true" /> Save draft</Button>
              <Button variant="outline" onClick={() => save("final")}>Mark final</Button>
              <Button onClick={() => { saveReport({ ...r, updatedAt: todayISO() }); window.print(); }}><Printer className="size-4" aria-hidden="true" /> Print / Save as PDF</Button>
            </div>
          </div>
          <p className="no-print text-sm text-muted-foreground">Summary text is filled in from recorded data only, using a fixed template. Please review and edit before sharing.</p>
          <article className={`space-y-6 ${r.familyFriendly ? "text-lg" : ""}`}>
            <header className="rounded-2xl border bg-card p-6 print-plain">
              <h1 className="text-2xl font-bold">{r.familyFriendly ? `${student.name}'s progress report` : r.title}</h1>
              <p className="text-muted-foreground">{student.name} · Grade {student.grade} · {fmtDate(r.start)} – {fmtDate(r.end)} · Case manager: {student.caseManager}</p>
            </header>
            {r.sections.map((sec, i) => {
              const g = goals.find((x) => x.id === sec.goalId);
              if (!g) return null;
              const upd = (k: "summary" | "comments", v: string) => setR({ ...r, sections: r.sections.map((s, j) => (j === i ? { ...s, [k]: v } : s)) });
              return (
                <section key={g.id} className={`print-avoid rounded-2xl border bg-card p-6 print-plain ${i > 0 ? "print-break" : ""}`}>
                  <p className="print-only mb-2 text-sm">{student.name} · {fmtDate(todayISO())}</p>
                  <h2 className="text-xl font-semibold">{g.area}</h2>
                  <p className="mt-1">{r.familyFriendly && g.plainLanguage ? g.plainLanguage : g.description}</p>
                  {g.method !== "observation" && <div className="mt-3"><GoalChart goal={g} entries={ge(g.id).filter((e) => e.date >= r.start && e.date <= r.end)} height={200} compact /></div>}
                  <Field id={`sum-${i}`} label="Summary" className="mt-4">
                    <Textarea id={`sum-${i}`} rows={4} className="no-print text-base" value={sec.summary} onChange={(e) => upd("summary", e.target.value)} />
                  </Field>
                  <p className="print-only">{sec.summary}</p>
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

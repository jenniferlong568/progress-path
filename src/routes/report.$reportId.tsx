import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Printer, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { parseISO } from "date-fns";
import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { explainGoal, explainObjective, goalView, inRange, type GoalView } from "@/lib/stats";
import { goalStatement, valueText, type Version } from "@/lib/statement";
import { RATINGS, suggestRating, type Rating } from "@/lib/rating";
import { fillSections } from "@/lib/reports";
import { UNIT_EDITABLE, isPercent, type Goal, type Objective, type Report, type ReportSection, type Student } from "@/lib/types";
import en, { type Strings } from "@/i18n/en";
import es, { STRINGS, type Lang } from "@/i18n/es";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Crumbs } from "@/components/Crumbs";
import { Field, NativeSelect } from "@/components/Field";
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

/** "2026–2027" for a school year starting in August. */
function schoolYear(iso: string) {
  const d = parseISO(iso);
  const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}–${y + 1}`;
}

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
  if (!r && stored) setR(stored);
  const student = students.find((s) => s.id === r?.studentId);
  const goals = goalsAll.filter((g) => g.studentId === r?.studentId);
  const periodName = periods.find((p) => p.id === r?.periodId)?.name ?? "Custom period";
  const data = { goals: goalsAll, objectives, entries };
  const lang: Lang = r?.language ?? "en";
  const sections = useMemo(
    () => (r && student ? withSpanish(fillSections(r, student, data, periodName), r, student, data, periodName) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [r, student, goalsAll, objectives, entries, periodName],
  );

  if (!r) return <p className="py-20 text-center">Report not found. <Link to="/" className="text-primary underline">Back to caseload</Link></p>;
  if (!student) return <p className="py-20 text-center">Student not found. <Link to="/" className="text-primary underline">Back to caseload</Link></p>;

  const s: Strings = STRINGS[lang];
  const range = { start: r.start, end: r.end };
  const version: Version = r.familyFriendly ? "family" : "teacher";
  const chosen = r.goalIds.map((id) => goals.find((g) => g.id === id)).filter((g) => !!g);
  const views = new Map(chosen.map((g) => [g.id, goalView(g, objectives, entries, range)]));
  const current = { ...r, sections };
  const missing = lang === "es" ? missingSpanish(chosen, objectives, version) : [];

  const update = (patch: Partial<Report>) => setR({ ...current, ...patch });
  const setSection = (goalId: string, patch: Partial<ReportSection>) =>
    update({ sections: sections.map((x) => (x.goalId === goalId ? { ...x, ...patch } : x)) });

  /** Rebuild every statement from data (after confirming, since it replaces edits). */
  function refill(next: Report, v: Version = next.familyFriendly ? "family" : "teacher", ask = true) {
    if (ask && !confirm("Rewrite all progress statements from the data? Your edits to the statements will be replaced (notes are kept).")) return;
    const name = periods.find((p) => p.id === next.periodId)?.name ?? "Custom period";
    const kept = next.sections.map((x) => ({ goalId: x.goalId, comments: x.comments, rating: x.rating }));
    const fresh = fillSections({ ...next, sections: [] }, student!, data, name, v).map((x) => ({ ...x, ...kept.find((k) => k.goalId === x.goalId), summary: x.summary, version: v }));
    const withFlag = { ...next, familyFriendly: v === "family" };
    setR({ ...withFlag, sections: withSpanish(fresh, withFlag, student!, data, name) });
  }

  function save(status: Report["status"] = r!.status, quiet = false) {
    const next = { ...current, status, updatedAt: todayISO() };
    setR(next);
    saveReport(next);
    if (!quiet) toast.success(status === "final" ? "Report saved as final" : "Draft saved");
  }

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.initials, to: "/student/$studentId", params: { studentId: student.id } }, { label: r.title }]} />

      <section aria-labelledby="settings-h" data-tour="report-settings" className="no-print mb-6 space-y-4 rounded-2xl border bg-accent/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="settings-h" className="text-2xl font-bold">{r.title}</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => save("draft")}><Save className="size-4" aria-hidden="true" /> Save draft</Button>
            <Button variant="outline" onClick={() => save("final")}>Mark final</Button>
            <Button onClick={() => { save(r.status, true); window.print(); }} data-tour="print-report"><Printer className="size-4" aria-hidden="true" /> Print progress report</Button>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          <div className="space-y-1.5">
            <span id="r-lang-label" className="block text-base font-medium">Report language</span>
            <ToggleGroup type="single" variant="outline" value={lang} aria-labelledby="r-lang-label" onValueChange={(v) => v && update({ language: v as Lang })}>
              <ToggleGroupItem value="en" className="h-11 px-4">English</ToggleGroupItem>
              <ToggleGroupItem value="es" className="h-11 px-4" lang="es">Español</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <Field id="r-period" label="Reporting period">
            <NativeSelect id="r-period" value={r.periodId} onChange={(e) => {
              const p = periods.find((x) => x.id === e.target.value);
              if (p) refill({ ...current, periodId: p.id, start: p.start, end: p.end, title: `${p.name} progress report` });
            }}>
              {periods.map((p) => <option key={p.id} value={p.id}>{p.name} ({en.date(p.start)} – {en.date(p.end)})</option>)}
              {r.periodId === "custom" && <option value="custom">Custom dates</option>}
            </NativeSelect>
          </Field>
          <div className="space-y-1.5">
            <span id="r-version-label" className="block text-base font-medium">Statements written for</span>
            <ToggleGroup type="single" variant="outline" value={version} aria-labelledby="r-version-label"
              onValueChange={(v) => v && v !== version && refill(current, v as Version)}>
              <ToggleGroupItem value="family" className="h-11 px-4">Families</ToggleGroupItem>
              <ToggleGroupItem value="teacher" className="h-11 px-4">Teachers (technical)</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="flex items-end">
            <Button variant="ghost" onClick={() => refill(current)}><RotateCcw className="size-4" aria-hidden="true" /> Refill statements from data</Button>
          </div>
        </div>
        <fieldset>
          <legend className="mb-2 font-medium">Goals in this report</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {goals.map((g) => (
              <label key={g.id} className="flex items-center gap-2">
                <Checkbox checked={r.goalIds.includes(g.id)} onCheckedChange={(c) => update({ goalIds: c === true ? [...r.goalIds, g.id] : r.goalIds.filter((x) => x !== g.id) })} />
                <span>{g.area}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-sm text-muted-foreground">Statements are filled in from recorded data with fixed templates — no AI. Edit anything below; it prints exactly as shown, without the buttons.</p>
      </section>

      {lang === "es" && missing.length > 0 && (
        <div className="no-print mb-4 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning" role="status">
          <p className="font-semibold">Some text has no Spanish version yet, so it appears in English:</p>
          <ul className="mt-1 list-disc pl-5">
            {missing.map((m) => <li key={m.key}>{m.label} — <Link to="/goal/$goalId" params={{ goalId: m.goalId }} className="underline">add it on the goal page</Link></li>)}
          </ul>
        </div>
      )}
      <article lang={lang} data-tour="report-doc" className="report-doc space-y-6 rounded-2xl border bg-card p-6 print:border-0 print:p-0" aria-label={s.report.title}>
        <ReportHeader r={current} student={student} periodName={s.periodName(periodName)} s={s} onChange={update} />
        {lang === "es" && (
          <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground print:border-black">
            {s.translationNote}{missing.length > 0 ? ` ${s.fallbackNote}` : ""}
          </p>
        )}
        {chosen.map((g, i) => {
          const v = views.get(g.id)!;
          const sec = sections.find((x) => x.goalId === g.id);
          if (!sec) return null;
          return (
            <GoalSection key={g.id} n={i + 1} v={v} sec={sec} range={range} student={student} s={s} version={version} periodName={s.periodName(periodName)}
              onChange={(patch) => setSection(g.id, patch)} />
          );
        })}
        <section className="print-avoid space-y-3 border-t pt-4">
          <Field id="r-notes" label={s.report.notes}>
            <Textarea id="r-notes" rows={3} className="no-print text-base" value={r.notes ?? ""} onChange={(e) => update({ notes: e.target.value })} />
          </Field>
          <p className="print-only min-h-16 whitespace-pre-line border-b border-black pb-2">{r.notes}</p>
          <div className="grid gap-6 pt-6 sm:grid-cols-[2fr_1fr]">
            <p className="border-t border-foreground pt-1 text-sm">{s.report.signature}</p>
            <p className="border-t border-foreground pt-1 text-sm">{s.report.date}</p>
          </div>
        </section>
      </article>
    </div>
  );
}

function ReportHeader({ r, student, periodName, s, onChange }: { r: Report; student: Student; periodName: string; s: Strings; onChange: (p: Partial<Report>) => void }) {
  const teacher = r.teacherName ?? student.caseManager;
  const date = r.reportDate ?? todayISO();
  return (
    <div className="border-b-2 border-foreground pb-4">
      <h2 className="text-2xl font-bold">{s.report.title}</h2>
      <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
        <div><dt className="text-muted-foreground">{s.report.student}</dt><dd className="text-lg font-semibold">{student.initials}</dd></div>
        <div><dt className="text-muted-foreground">{s.report.grade}</dt><dd className="font-medium">{s.report.gradeValue(student.grade)}</dd></div>
        <div><dt className="text-muted-foreground">{s.report.schoolYear}</dt><dd className="font-medium">{schoolYear(r.start)}</dd></div>
        <div><dt className="text-muted-foreground">{s.report.period}</dt><dd className="font-medium">{periodName}: {s.date(r.start)} – {s.date(r.end)}</dd></div>
        <div>
          <dt><label htmlFor="r-date" className="text-muted-foreground">{s.report.reportDate}</label></dt>
          <dd>
            <Input id="r-date" type="date" className="no-print h-9 w-44" value={date} onChange={(e) => onChange({ reportDate: e.target.value })} />
            <span className="print-only font-medium">{s.date(date)}</span>
          </dd>
        </div>
        <div>
          <dt><label htmlFor="r-teacher" className="text-muted-foreground">{s.report.caseManager}</label></dt>
          <dd>
            <Input id="r-teacher" className="no-print h-9" value={teacher} onChange={(e) => onChange({ teacherName: e.target.value })} />
            <span className="print-only font-medium">{teacher}</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}

function GoalSection({ n, v, sec, range, student, s, version, periodName, onChange }: {
  n: number; v: GoalView; periodName: string; sec: ReportSection; range: { start: string; end: string }; student: Student; s: Strings; version: Version;
  onChange: (p: Partial<ReportSection>) => void;
}) {
  const g = v.goal;
  const suggested = suggestRating(v, range);
  const rating: Rating = sec.rating ?? suggested;
  const methods = [...new Set(v.objectives.map((x) => s.methods[x.o.method]))].join("; ");
  const spanish = s.lang === "es";
  const text = (spanish ? sec.summaryEs : sec.summary) ?? "";
  return (
    <section className={`print-avoid space-y-4 ${n > 1 ? "print-break border-t pt-6" : ""}`} aria-labelledby={`rg-${g.id}`}>
      {n > 1 && <p className="print-only text-xs">{student.initials} · {s.report.period}: {s.date(range.start)} – {s.date(range.end)}</p>}
      <div>
        <h3 id={`rg-${g.id}`} className="text-xl font-semibold">{s.report.annualGoal(n, s.area(g.area))}</h3>
        <p className="mt-1 text-base" lang="en">{g.description}</p>
        {version === "family" && g.familyLanguage && (
          <p className="mt-1 text-muted-foreground"><span className="font-medium">{s.report.inFamilyWords}:</span> {s.goalName(g, "family")}</p>
        )}
        <p className="mt-2 text-sm"><span className="font-medium">{s.report.measuredBy}:</span> {methods || "—"}</p>
      </div>

      <div>
        <div className="no-print flex flex-wrap items-end gap-3">
          <Field id={`rating-${g.id}`} label={s.report.rating} className="min-w-80 flex-1">
            <NativeSelect id={`rating-${g.id}`} value={rating} onChange={(e) => onChange({ rating: e.target.value as Rating })}>
              {RATINGS.map((k) => <option key={k} value={k}>{s.ratings[k]}{k === suggested ? " (suggested from data)" : ""}</option>)}
            </NativeSelect>
          </Field>
          <span className="pb-2"><StatusBadge status={v.status} explain={explainGoal(v)} /></span>
        </div>
        <div className="print-only">
          <p className="font-semibold">{s.report.rating}</p>
          <ul className="mt-1 grid gap-0.5 text-sm sm:grid-cols-2">
            {RATINGS.map((k) => <li key={k}>{k === rating ? "☒" : "☐"} {s.ratings[k]}</li>)}
          </ul>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="mb-1 text-left font-semibold">{s.report.objectives}</caption>
          <thead>
            <tr className="border-b-2 border-foreground/60">
              <th scope="col" className="p-2">{s.report.objective}</th>
              <th scope="col" className="p-2">{s.report.measuredBy}</th>
              <th scope="col" className="p-2">{s.report.baseline}</th>
              <th scope="col" className="p-2">{s.report.target}</th>
              <th scope="col" className="p-2">{s.report.current}</th>
              <th scope="col" className="p-2">{s.report.dataPoints}</th>
              <th scope="col" className="p-2">{s.report.status}</th>
            </tr>
          </thead>
          <tbody>
            {v.objectives.map(({ o, entries, check }, i) => {
              const inP = inRange(entries, range);
              const avg = inP.length ? inP.reduce((a, e) => a + e.value, 0) / inP.length : null;
              return (
                <tr key={o.id} className="border-b align-top">
                  <td className="p-2">{i + 1}. {s.objectiveName(o, version)}</td>
                  <td className="p-2">{s.methods[o.method]}{o.method === "rubric" || isPercent(o.method) ? "" : ` (${s.unitOf(o)})`}</td>
                  <td className="p-2">{valueText(o, o.baseline, s)}</td>
                  <td className="p-2">{valueText(o, o.target, s)}</td>
                  <td className="p-2">{inP.length ? s.report.latestAndAverage(valueText(o, inP[inP.length - 1].value, s), valueText(o, avg!, s)) : s.report.noData}</td>
                  <td className="p-2">{inP.length}</td>
                  <td className="p-2">
                    <span className="no-print"><StatusBadge status={check.status} explain={explainObjective(o, check)} /></span>
                    <span className="print-only">{s.statuses[check.status]}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <Field id={`sum-${g.id}`} label={s.report.statement}>
          <Textarea id={`sum-${g.id}`} rows={8} className="no-print text-base leading-relaxed" value={text} onChange={(e) => onChange(spanish ? { summaryEs: e.target.value } : { summary: e.target.value })} />
        </Field>
        <p className="print-only whitespace-pre-line leading-relaxed">{text}</p>
        <button type="button" className="no-print mt-1 text-sm text-primary underline underline-offset-4"
          onClick={() => {
            if (!confirm("Rewrite this statement from the data? Your edits to it will be replaced.")) return;
            const fresh = goalStatement(student, v, range, { version, periodName, rating: sec.rating, strings: s });
            onChange(spanish ? { summaryEs: fresh } : { summary: fresh });
          }}>
          Regenerate this statement from data
        </button>
      </div>

      <div>
        <Field id={`notes-${g.id}`} label={s.report.goalNotes}>
          <Textarea id={`notes-${g.id}`} rows={2} className="no-print text-base" value={sec.comments} onChange={(e) => onChange({ comments: e.target.value })} />
        </Field>
        <p className="print-only min-h-10 whitespace-pre-line border-b border-black pb-2">{sec.comments}</p>
      </div>
    </section>
  );
}

type Data = Parameters<typeof fillSections>[2];

/** Adds the Spanish statement (from Spanish templates) to sections that don't have one yet. */
function withSpanish(sections: ReportSection[], r: Report, student: Student, data: Data, periodName: string): ReportSection[] {
  const range = { start: r.start, end: r.end };
  return sections.map((sec) => {
    if (sec.summaryEs != null) return sec;
    const goal = data.goals.find((g) => g.id === sec.goalId);
    if (!goal) return sec;
    const v = goalView(goal, data.objectives, data.entries, range);
    const version = sec.version ?? (r.familyFriendly ? "family" : "teacher");
    return { ...sec, summaryEs: goalStatement(student, v, range, { version, periodName: es.periodName(periodName), rating: sec.rating, strings: es }) };
  });
}

/** Teacher-written text that has no Spanish version, so it prints in English. */
function missingSpanish(goals: Goal[], objectives: Objective[], version: Version) {
  const out: { key: string; goalId: string; label: string }[] = [];
  for (const g of goals) {
    if (version === "family" && !g.familyLanguageEs) out.push({ key: g.id, goalId: g.id, label: `${g.area} goal: Spanish family-friendly language` });
    objectives.filter((o) => o.goalId === g.id).forEach((o, i) => {
      if (!o.familyLanguageEs) out.push({ key: o.id, goalId: g.id, label: `${g.area} objective ${i + 1}: Spanish family-friendly language` });
      if (UNIT_EDITABLE[o.method] && !o.unitEs) out.push({ key: o.id + "u", goalId: g.id, label: `${g.area} objective ${i + 1}: unit in Spanish` });
    });
  }
  return out;
}

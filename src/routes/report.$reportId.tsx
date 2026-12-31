import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, CircleDashed, CircleHelp, Eye, Lock, MinusCircle, Pencil, Printer, RotateCcw, TrendingUp, Trophy, Unlock } from "lucide-react";
import { toast } from "sonner";
import { parseISO } from "date-fns";
import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { explainObjective, goalView, inRange, valueIn, type GoalView, type ObjectiveView } from "@/lib/stats";
import { goalStatement, type Version } from "@/lib/statement";
import { RATINGS, suggestRating, type Rating } from "@/lib/rating";
import { fillSections, withSpanishWording } from "@/lib/reports";
import { cn } from "@/lib/utils";
import { UNIT_EDITABLE, type Goal, type Objective, type Report, type ReportSection, type Student } from "@/lib/types";
import en, { type Strings } from "@/i18n/en";
import es, { STRINGS, UNITS_ES, type Lang } from "@/i18n/es";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Crumbs } from "@/components/Crumbs";
import { NativeSelect } from "@/components/Field";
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

const RATING_LOOK: Record<Rating, { icon: typeof Trophy; cls: string }> = {
  met: { icon: Trophy, cls: "bg-primary text-primary-foreground border-primary" },
  sufficient: { icon: CheckCircle2, cls: "bg-success-soft text-success border-success/40" },
  some: { icon: TrendingUp, cls: "bg-warning-soft text-warning border-warning/40" },
  none: { icon: MinusCircle, cls: "bg-destructive/10 text-destructive border-destructive/40" },
  not_introduced: { icon: CircleDashed, cls: "bg-muted text-muted-foreground border-border" },
  not_enough_data: { icon: CircleHelp, cls: "bg-info-soft text-info border-info/40" },
};

/** The goal's progress rating as a badge: icon, colour and words. */
function RatingPill({ rating, s, className }: { rating: Rating; s: Strings; className?: string }) {
  const { icon: Icon, cls } = RATING_LOOK[rating];
  return (
    <span className={cn("inline-flex items-start gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold leading-snug print:border-black print:bg-white print:text-black", cls, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {s.ratings[rating]}
    </span>
  );
}

function ReportPage() {
  const { reportId } = Route.useParams();
  const r = useStore((s) => s.reports.find((x) => x.id === reportId));
  const students = useStore((s) => s.students);
  const goalsAll = useStore((s) => s.goals);
  const objectives = useStore((s) => s.objectives);
  const entries = useStore((s) => s.entries);
  const periods = useStore((s) => s.periods);
  const saveReport = useStore((s) => s.saveReport);
  const [editing, setEditing] = useState(false);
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
  const spanish = lang === "es";
  const range = { start: r.start, end: r.end };
  const version: Version = r.familyFriendly ? "family" : "teacher";
  const chosen = goals.filter((g) => r.goalIds.includes(g.id));
  const views = new Map(chosen.map((g) => [g.id, goalView(g, objectives, entries, range)]));
  const current = { ...r, sections };
  const missing = spanish ? missingSpanish(chosen, objectives) : [];
  const ratingOf = (goalId: string) => sections.find((x) => x.goalId === goalId)?.rating ?? suggestRating(views.get(goalId)!, range);
  const final = r.status === "final";

  /** Every change is saved straight away. */
  const update = (patch: Partial<Report>) => saveReport({ ...current, ...patch, updatedAt: todayISO() });
  const setSection = (goalId: string, patch: Partial<ReportSection>) =>
    update({ sections: sections.map((x) => (x.goalId === goalId ? { ...x, ...patch } : x)) });

  /** Rebuild every statement from data (after confirming, since it replaces edits). */
  function refill(next: Report, v: Version = next.familyFriendly ? "family" : "teacher", ask = true) {
    if (ask && !confirm("Rewrite all progress statements from the data? Your edits to the statements will be replaced (notes are kept).")) return;
    const name = periods.find((p) => p.id === next.periodId)?.name ?? "Custom period";
    const kept = next.sections.map((x) => ({ goalId: x.goalId, comments: x.comments, commentsEs: x.commentsEs, rating: x.rating }));
    const fresh = fillSections({ ...next, sections: [] }, student!, data, name, v)
      .map((x) => ({ ...x, ...kept.find((k) => k.goalId === x.goalId), summary: x.summary, version: v }));
    const withFlag = { ...next, familyFriendly: v === "family" };
    saveReport({ ...withFlag, sections: withSpanish(fresh, withFlag, student!, data, name), updatedAt: todayISO() });
  }

  function print() {
    if (missing.length && !confirm(`${missing.length} ${missing.length === 1 ? "piece" : "pieces"} of teacher-written text in this Spanish report ${missing.length === 1 ? "is" : "are"} still in English. Click Cancel, then Edit, to add the Spanish wording right on the report. Print anyway?`)) return;
    update({});
    const title = document.title;
    document.title = `${s.report.title} — ${student!.initials}`;
    window.print();
    document.title = title;
  }

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.initials, to: "/student/$studentId", params: { studentId: student.id } }, { label: r.title }]} />

      {/* Toolbar: app controls, never printed. */}
      <section aria-labelledby="settings-h" className="no-print mb-6 rounded-2xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 id="settings-h" className="text-xl font-bold">{r.title}</h1>
            <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold", final ? "border-success/40 bg-success-soft text-success" : "bg-muted text-muted-foreground")}>
              {final ? "Final" : "Draft"} · saved automatically
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant={editing ? "default" : "outline"} onClick={() => setEditing(!editing)} aria-pressed={editing}>
              {editing ? <><Eye className="size-4" aria-hidden="true" /> Done editing</> : <><Pencil className="size-4" aria-hidden="true" /> Edit</>}
            </Button>
            <Button variant="ghost" onClick={() => { update({ status: final ? "draft" : "final" }); toast.success(final ? "Reopened as a draft" : "Marked as final"); }}>
              {final ? <><Unlock className="size-4" aria-hidden="true" /> Reopen as draft</> : <><Lock className="size-4" aria-hidden="true" /> Mark final</>}
            </Button>
            <Button onClick={print} data-tour="print-report"><Printer className="size-4" aria-hidden="true" /> Print progress report</Button>
          </div>
        </div>
        <div data-tour="report-settings" className="flex flex-wrap items-end gap-x-6 gap-y-3 p-4">
          <div className="space-y-1">
            <span id="r-lang-label" className="block text-sm font-medium">Language</span>
            <ToggleGroup type="single" variant="outline" value={lang} aria-labelledby="r-lang-label" onValueChange={(v) => v && update({ language: v as Lang })}>
              <ToggleGroupItem value="en" className="h-10 px-3">English</ToggleGroupItem>
              <ToggleGroupItem value="es" className="h-10 px-3" lang="es">Español</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="space-y-1">
            <span id="r-version-label" className="block text-sm font-medium">Written for</span>
            <ToggleGroup type="single" variant="outline" value={version} aria-labelledby="r-version-label"
              onValueChange={(v) => v && v !== version && refill(current, v as Version)}>
              <ToggleGroupItem value="family" className="h-10 px-3">Families</ToggleGroupItem>
              <ToggleGroupItem value="teacher" className="h-10 px-3">Teachers</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="w-64 space-y-1">
            <label htmlFor="r-period" className="block text-sm font-medium">Reporting period</label>
            <NativeSelect id="r-period" className="h-10" value={r.periodId} onChange={(e) => {
              const p = periods.find((x) => x.id === e.target.value);
              if (p) refill({ ...current, periodId: p.id, start: p.start, end: p.end, title: `${p.name} progress report` });
            }}>
              {periods.map((p) => <option key={p.id} value={p.id}>{p.name} ({en.date(p.start)} – {en.date(p.end)})</option>)}
              {r.periodId === "custom" && <option value="custom">Custom dates</option>}
            </NativeSelect>
          </div>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">Goals included</legend>
            <div className="flex flex-wrap gap-1.5">
              {goals.map((g) => {
                const on = r.goalIds.includes(g.id);
                return (
                  <button key={g.id} type="button" aria-pressed={on}
                    onClick={() => update({ goalIds: on ? r.goalIds.filter((x) => x !== g.id) : [...r.goalIds, g.id] })}
                    className={cn("h-10 rounded-md border px-3 text-sm font-medium", on ? "border-primary bg-accent text-accent-foreground" : "bg-card text-muted-foreground line-through")}>
                    {g.area}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <Button variant="ghost" className="h-10" onClick={() => refill(current)}><RotateCcw className="size-4" aria-hidden="true" /> Refill statements from data</Button>
        </div>
        <p className="border-t px-4 py-2 text-sm text-muted-foreground">
          {editing ? "Editing: change ratings, statements and notes below. " : "This is how the report will print. Click Edit to change ratings, statements or notes. "}
          {spanish ? "Statements and notes are kept separately for each language." : "Statements come from recorded data with fixed templates — no AI."}
        </p>
      </section>

      {missing.length > 0 && (
        <div className="no-print mb-4 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning" role="status">
          <p className="font-semibold">
            {missing.length} {missing.length === 1 ? "piece" : "pieces"} of teacher-written text {missing.length === 1 ? "has" : "have"} no Spanish version yet, so {missing.length === 1 ? "it appears" : "they appear"} in English.
          </p>
          <p className="mt-1">
            {editing ? "Type the Spanish wording in the highlighted boxes below." : "Click Edit to type the Spanish wording right on the report."} It is saved to the goal, so future reports use it too.
          </p>
          <ul className="mt-1 list-disc pl-5">
            {missing.map((m) => <li key={m.key}>{m.label}</li>)}
          </ul>
        </div>
      )}

      <article lang={lang} data-tour="report-doc" aria-label={s.report.title}
        className="report-doc mx-auto max-w-4xl space-y-8 rounded-2xl border bg-card p-6 sm:p-10 print:max-w-none print:border-0 print:p-0">
        <ReportHeader r={current} student={student} periodName={s.periodName(periodName)} s={s} editing={editing} onChange={update} />
        {spanish && (
          <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground print:border-black">
            {s.translationNote}{missing.length > 0 ? ` ${s.fallbackNote}` : ""}
          </p>
        )}

        {chosen.length > 0 && (
          <section aria-labelledby="sum-h" className="print-avoid">
            <h3 id="sum-h" className="mb-3 text-lg font-semibold">{s.report.summary}</h3>
            <ul className="divide-y rounded-xl border">
              {chosen.map((g, i) => (
                <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <a href={`#rg-${g.id}`} className="font-medium underline-offset-4 hover:underline print:no-underline">
                    {s.report.annualGoal(i + 1, s.area(g.area))}
                  </a>
                  <RatingPill rating={ratingOf(g.id)} s={s} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {chosen.map((g, i) => {
          const sec = sections.find((x) => x.goalId === g.id);
          if (!sec) return null;
          return (
            <GoalSection key={g.id} n={i + 1} v={views.get(g.id)!} sec={sec} range={range} student={student} s={s} version={version}
              periodName={s.periodName(periodName)} editing={editing} onChange={(patch) => setSection(g.id, patch)} />
          );
        })}

        <section className="print-avoid space-y-6 border-t pt-6">
          <EditableText id="r-notes" label={s.report.notes} editing={editing} rows={3}
            value={(spanish ? r.notesEs : r.notes) ?? ""} onChange={(v) => update(spanish ? { notesEs: v } : { notes: v })} />
          <div className="grid gap-8 pt-6 sm:grid-cols-[2fr_1fr]">
            <p className="border-t border-foreground pt-1 text-sm">{s.report.signature}</p>
            <p className="border-t border-foreground pt-1 text-sm">{s.report.date}</p>
          </div>
        </section>
      </article>
    </div>
  );
}

/** Text that is a box while editing and plain text otherwise; always plain text on paper. Empty text leaves writing lines. */
function EditableText({ id, label, value, onChange, editing, rows = 2 }: {
  id: string; label: string; value: string; onChange: (v: string) => void; editing: boolean; rows?: number;
}) {
  return (
    <div className="space-y-2">
      {editing ? <label htmlFor={id} className="block font-semibold">{label}</label> : <h4 className="font-semibold">{label}</h4>}
      {editing && <Textarea id={id} rows={rows} className="no-print text-base leading-relaxed" value={value} onChange={(e) => onChange(e.target.value)} />}
      <div className={editing ? "print-only" : ""}>
        {value.trim() ? (
          <div className="space-y-3 leading-relaxed">{value.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>
        ) : (
          <div aria-hidden="true" className="space-y-6 pt-4">{Array.from({ length: rows }, (_, i) => <div key={i} className="border-b border-foreground/40" />)}</div>
        )}
      </div>
    </div>
  );
}

function Item({ label, children, htmlFor }: { label: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{htmlFor ? <label htmlFor={htmlFor}>{label}</label> : label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}

function ReportHeader({ r, student, periodName, s, editing, onChange }: {
  r: Report; student: Student; periodName: string; s: Strings; editing: boolean; onChange: (p: Partial<Report>) => void;
}) {
  const teacher = r.teacherName ?? student.caseManager;
  const date = r.reportDate ?? todayISO();
  return (
    <div className="border-b-2 border-foreground pb-5">
      <h2 className="text-2xl font-bold">{s.report.title}</h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3">
        <Item label={s.report.student}><span className="text-lg font-bold">{student.initials}</span></Item>
        <Item label={s.report.grade}>{s.report.gradeValue(student.grade)}</Item>
        <Item label={s.report.schoolYear}>{schoolYear(r.start)}</Item>
        <Item label={s.report.period}>{periodName}<span className="block text-sm font-normal text-muted-foreground">{s.date(r.start)} – {s.date(r.end)}</span></Item>
        <Item label={s.report.reportDate} htmlFor={editing ? "r-date" : undefined}>
          {editing && <Input id="r-date" type="date" className="no-print h-9 w-44" value={date} onChange={(e) => onChange({ reportDate: e.target.value })} />}
          <span className={editing ? "print-only" : ""}>{s.date(date)}</span>
        </Item>
        <Item label={s.report.caseManager} htmlFor={editing ? "r-teacher" : undefined}>
          {editing && <Input id="r-teacher" className="no-print h-9" value={teacher} onChange={(e) => onChange({ teacherName: e.target.value })} />}
          <span className={editing ? "print-only" : ""}>{s.personName(teacher)}</span>
        </Item>
      </dl>
    </div>
  );
}

/**
 * Spanish wording typed straight onto the Spanish report. It is saved to the goal or objective
 * when the field loses focus, so the statement is only updated once per change.
 */
function SpanishField({ id, label, value, placeholder, onCommit }: {
  id: string; label: string; value: string; placeholder: string; onCommit: (text: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div className={cn("no-print mt-2 rounded-lg border p-2.5", value ? "border-border" : "border-warning/50 bg-warning-soft/60")}>
      <label htmlFor={id} className="block text-xs font-semibold">{label}</label>
      <Input id={id} lang="es" className="mt-1 h-9 bg-card" value={text} placeholder={placeholder}
        onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() !== value && onCommit(text.trim())} />
    </div>
  );
}

function GoalSection({ n, v, sec, range, student, s, version, periodName, editing, onChange }: {
  n: number; v: GoalView; periodName: string; sec: ReportSection; range: { start: string; end: string }; student: Student; s: Strings;
  version: Version; editing: boolean; onChange: (p: Partial<ReportSection>) => void;
}) {
  const g = v.goal;
  const spanish = s.lang === "es";
  const saveGoal = useStore((st) => st.saveGoal);
  const suggested = suggestRating(v, range);
  const rating: Rating = sec.rating ?? suggested;
  const methods = [...new Set(v.objectives.map((x) => s.methods[x.o.method]))].join(" · ");
  const text = (spanish ? sec.summaryEs : sec.summary) ?? "";
  // The Spanish report shows the teacher's Spanish wording; the English report shows the IEP wording.
  const goalText = spanish ? s.goalName(g, version) : g.description;
  return (
    <section id={`rg-${g.id}`} className="print-break space-y-6 border-t-2 border-foreground/20 pt-8 print:border-foreground" aria-labelledby={`rg-h-${g.id}`}>
      <p className="print-only text-xs">{student.initials} · {periodName}: {s.date(range.start)} – {s.date(range.end)}</p>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 id={`rg-h-${g.id}`} className="text-xl font-bold">{s.report.annualGoal(n, s.area(g.area))}</h3>
          <p className="mt-2 text-lg leading-snug">{goalText}</p>
          {spanish && editing && (
            <SpanishField id={`es-g-${g.id}`} label={s.spanishFields.goal} value={g.familyLanguageEs ?? ""} placeholder={g.familyLanguage || g.description}
              onCommit={(t) => saveGoal({ ...g, familyLanguageEs: t })} />
          )}
          {!spanish && version === "family" && g.familyLanguage && (
            <p className="mt-1 text-muted-foreground"><span className="font-medium">{s.report.inFamilyWords}:</span> {g.familyLanguage}</p>
          )}
          <p className="mt-2 text-sm text-muted-foreground">{s.report.measuredBy}: {methods || "—"}</p>
        </div>
        <div className="w-full space-y-1 sm:w-72">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{s.report.rating}</p>
          {editing ? (
            <NativeSelect id={`rating-${g.id}`} aria-label={s.report.rating} className="no-print" value={rating} onChange={(e) => onChange({ rating: e.target.value as Rating })}>
              {RATINGS.map((k) => <option key={k} value={k}>{s.ratings[k]}{k === suggested ? ` ${s.report.suggested}` : ""}</option>)}
            </NativeSelect>
          ) : null}
          <RatingPill rating={rating} s={s} className={cn("w-full", editing && "print-only")} />
        </div>
      </div>

      <div>
        <h4 className="mb-3 font-semibold">{s.report.objectives}</h4>
        <ol className="space-y-3">
          {v.objectives.map((ov, i) => (
            <ObjectiveRow key={ov.o.id} n={i + 1} ov={ov} range={range} s={s} version={version} editing={editing}
              onRenamed={(from, to) => spanish && text.includes(from) && from !== to && onChange({ summaryEs: text.split(from).join(to) })} />
          ))}
        </ol>
      </div>

      <div className="rounded-xl bg-muted/40 p-5 print:bg-white print:p-0">
        <EditableText id={`sum-${g.id}`} label={s.report.statement} editing={editing} rows={8} value={text}
          onChange={(t) => onChange(spanish ? { summaryEs: t } : { summary: t })} />
        {editing && (
          <button type="button" className="no-print mt-2 text-sm text-primary underline underline-offset-4"
            onClick={() => {
              if (!confirm(s.report.confirmRegenerate)) return;
              const fresh = goalStatement(student, v, range, { version, periodName, rating: sec.rating, strings: s });
              onChange(spanish ? { summaryEs: fresh } : { summary: fresh });
            }}>
            {s.report.regenerate}
          </button>
        )}
      </div>

      <EditableText id={`notes-${g.id}`} label={s.report.goalNotes} editing={editing} rows={2}
        value={(spanish ? sec.commentsEs : sec.comments) ?? ""} onChange={(t) => onChange(spanish ? { commentsEs: t } : { comments: t })} />

      <div className="print-only text-xs">
        <p className="font-semibold">{s.report.rating}</p>
        <ul className="mt-1 grid grid-cols-2 gap-x-4">
          {RATINGS.map((k) => <li key={k}>{k === rating ? "☒" : "☐"} {s.ratings[k]}</li>)}
        </ul>
      </div>
    </section>
  );
}

/** One objective: its status and a bar from the starting point to the goal. */
function ObjectiveRow({ n, ov, range, s, version, editing, onRenamed }: {
  n: number; ov: ObjectiveView; range: { start: string; end: string }; s: Strings; version: Version; editing: boolean;
  /** Called after Spanish wording or a unit changes, so the statement can use the new words. */
  onRenamed: (from: string, to: string) => void;
}) {
  const saveObjective = useStore((st) => st.saveObjective);
  const spanish = s.lang === "es";
  const { o, entries, check } = ov;
  const inP = inRange(entries, range);
  const name = s.objectiveName(o, version).replace(/\.\s*$/, "");
  const today = todayISO();
  const asOf = today < range.start ? range.start : today > range.end ? range.end : today;
  const t0 = parseISO(o.baselineDate).getTime(), t1 = parseISO(o.targetDate).getTime();
  const expected = o.baseline + (o.target - o.baseline) * Math.min(1, Math.max(0, (parseISO(asOf).getTime() - t0) / (t1 - t0 || 1)));
  const latest = inP.at(-1)?.value;
  const avg = inP.length ? inP.reduce((a, e) => a + e.value, 0) / inP.length : null;
  // Position along the bar, 0 = starting point, 1 = goal (works when lower is better too).
  const pos = (x: number) => Math.min(1, Math.max(0, o.target === o.baseline ? 1 : (x - o.baseline) / (o.target - o.baseline))) * 100;
  const val = (x: number) => valueIn(o, x, s);
  return (
    <li className="print-avoid rounded-xl border p-4 print:border-black">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 flex-1 font-medium"><span className="text-muted-foreground">{n}.</span> {name}</p>
        <span className="no-print">
          <StatusBadge status={check.status} label={s.statuses[check.status]} explain={explainObjective(o, check, s)} explainTitle={s.explain.title} />
        </span>
        <span className="print-only text-sm font-semibold">{s.statuses[check.status]}</span>
      </div>
      {spanish && editing && (
        <div className="grid gap-x-3 sm:grid-cols-[2fr_1fr]">
          <SpanishField id={`es-o-${o.id}`} label={s.spanishFields.objective} value={o.familyLanguageEs ?? ""} placeholder={o.familyLanguage || o.description}
            onCommit={(t) => {
              const from = name;
              saveObjective({ ...o, familyLanguageEs: t });
              onRenamed(from, s.objectiveName({ ...o, familyLanguageEs: t }, version).replace(/\.\s*$/, ""));
            }} />
          {UNIT_EDITABLE[o.method] && (
            <SpanishField id={`es-u-${o.id}`} label={s.spanishFields.unit} value={o.unitEs ?? ""} placeholder={UNITS_ES[o.unit.toLowerCase()] ?? o.unit}
              onCommit={(t) => {
                const from = s.unitOf(o);
                saveObjective({ ...o, unitEs: t });
                onRenamed(from, s.unitOf({ ...o, unitEs: t }));
              }} />
          )}
        </div>
      )}
      {latest == null ? (
        <p className="mt-2 text-sm text-muted-foreground">{s.report.noData}</p>
      ) : (
        <div className="mt-3">
          <svg viewBox="0 0 100 12" preserveAspectRatio="none" className="h-4 w-full" role="img"
            aria-label={s.report.track.describe(name, val(o.baseline), val(latest), val(expected), val(o.target))}>
            <rect x="0" y="4" width="100" height="4" rx="2" fill="var(--color-muted)" stroke="var(--color-border)" strokeWidth="0.3" />
            <rect x="0" y="4" width={pos(latest)} height="4" rx="2" fill="var(--color-primary)" />
            <rect x={Math.min(99.4, pos(expected))} y="0.5" width="0.6" height="11" fill="var(--color-foreground)" />
            <rect x={Math.max(0, Math.min(98.4, pos(latest) - 0.8))} y="1.5" width="1.6" height="9" rx="0.5" fill="var(--color-primary)" stroke="var(--color-card)" strokeWidth="0.3" />
          </svg>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-muted-foreground">{s.report.track.start}</dt><dd>{val(o.baseline)}</dd></div>
            <div><dt className="text-xs text-muted-foreground"><span aria-hidden="true" className="mr-1 inline-block size-2 rounded-sm bg-primary align-middle" />{s.report.track.latest}</dt><dd className="font-semibold">{val(latest)}</dd></div>
            <div><dt className="text-xs text-muted-foreground"><span aria-hidden="true" className="mr-1 inline-block h-2.5 w-0.5 bg-foreground align-middle" />{s.report.track.expected}</dt><dd>{val(expected)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">{s.report.track.goal}</dt><dd>{val(o.target)}</dd></div>
          </dl>
          <p className="mt-1 text-xs text-muted-foreground">{s.report.track.results(inP.length, val(avg!))}</p>
        </div>
      )}
    </li>
  );
}

type Data = Parameters<typeof fillSections>[2];

/** Adds the Spanish statement (from Spanish templates) to sections that don't have one yet. */
function withSpanish(sections: ReportSection[], r: Report, student: Student, data: Data, periodName: string): ReportSection[] {
  const range = { start: r.start, end: r.end };
  return sections.map((sec) => {
    const goal = data.goals.find((g) => g.id === sec.goalId);
    if (!goal) return sec;
    if (sec.summaryEs != null) {
      const version = sec.version ?? (r.familyFriendly ? "family" : "teacher");
      return { ...sec, summaryEs: withSpanishWording(sec.summaryEs, data.objectives.filter((o) => o.goalId === goal.id), version) };
    }
    const v = goalView(goal, data.objectives, data.entries, range);
    const version = sec.version ?? (r.familyFriendly ? "family" : "teacher");
    return { ...sec, summaryEs: goalStatement(student, v, range, { version, periodName: es.periodName(periodName), rating: sec.rating, strings: es }) };
  });
}

/** Teacher-written text that has no Spanish version, so it shows in English on the Spanish report. */
function missingSpanish(goals: Goal[], objectives: Objective[]) {
  const out: { key: string; goalId: string; label: string }[] = [];
  for (const g of goals) {
    if (!g.familyLanguageEs) out.push({ key: g.id, goalId: g.id, label: `${g.area} goal: Spanish wording` });
    objectives.filter((o) => o.goalId === g.id).forEach((o, i) => {
      if (!o.familyLanguageEs) out.push({ key: o.id, goalId: g.id, label: `${g.area} objective ${i + 1}: Spanish wording` });
      if (UNIT_EDITABLE[o.method] && !o.unitEs && !UNITS_ES[o.unit.toLowerCase()]) out.push({ key: o.id + "u", goalId: g.id, label: `${g.area} objective ${i + 1}: unit in Spanish` });
    });
  }
  return out;
}


import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, FilePlus2, FileText, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { useCurrentPeriod, useStore } from "@/lib/store";
import { fmtDate } from "@/lib/dates";
import { explainGoal, formatEntryValue, goalView, sortByDate } from "@/lib/stats";
import { SOURCES, type Entry, type Goal, type Objective } from "@/lib/types";
import { downloadFile, safeName, toCSV } from "@/lib/csv";
import { newReport } from "@/lib/reports";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AtAGlance, StatusBadge } from "@/components/StatusBadge";
import { GoalForm, ObjectiveForm } from "@/components/GoalForm";
import { ObjectivePanel } from "@/components/ObjectivePanel";
import { StudentForm } from "@/components/StudentForm";
import { StatementDialog } from "@/components/StatementDialog";
import { Crumbs } from "@/components/Crumbs";
import { NativeSelect } from "@/components/Field";
import { SourceTag } from "@/components/EntryList";

export const Route = createFileRoute("/student/$studentId")({
  head: () => ({
    meta: [
      { title: "Student profile — Progress Path" },
      { name: "description", content: "IEP goals, progress evidence and reports for one student." },
      { property: "og:title", content: "Student profile — Progress Path" },
      { property: "og:description", content: "IEP goals, progress evidence and reports for one student." },
    ],
  }),
  component: StudentPage,
});

function StudentPage() {
  const { studentId } = Route.useParams();
  const student = useStore((s) => s.students.find((x) => x.id === studentId));
  const allGoals = useStore((s) => s.goals);
  const allObjectives = useStore((s) => s.objectives);
  const allEntries = useStore((s) => s.entries);
  const reports = useStore((s) => s.reports);
  const role = useStore((s) => s.role);
  const openData = useStore((s) => s.openData);
  const saveReport = useStore((s) => s.saveReport);
  const deleteReport = useStore((s) => s.deleteReport);
  const period = useCurrentPeriod();
  const navigate = useNavigate();
  const [editingStudent, setEditingStudent] = useState(false);
  const [statementGoal, setStatementGoal] = useState<Goal | null>(null);
  const [goalForm, setGoalForm] = useState<{ open: boolean; goal?: Goal }>({ open: false });
  const [objForm, setObjForm] = useState<{ open: boolean; goalId?: string; objective?: Objective }>({ open: false });
  const goals = useMemo(() => allGoals.filter((g) => g.studentId === studentId), [allGoals, studentId]);
  const objectives = useMemo(() => allObjectives.filter((o) => goals.some((g) => g.id === o.goalId)), [allObjectives, goals]);
  const entries = useMemo(() => allEntries.filter((e) => objectives.some((o) => o.id === e.objectiveId)), [allEntries, objectives]);
  const readOnly = role !== "case_manager";

  if (!student || (readOnly && !student.sharedWith.includes(role))) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-semibold">Student not available</h1>
        <p className="mt-2 text-muted-foreground">This student doesn't exist or hasn't been shared with you.</p>
        <Button asChild className="mt-6"><Link to="/">Back to caseload</Link></Button>
      </div>
    );
  }

  function exportStudent() {
    const rows: (string | number | null)[][] = [["Student", "Goal area", "Goal", "Objective", "Date", "Result", "Evidence source", "Description", "Where stored", "Notes"]];
    for (const e of sortByDate(entries)) {
      const o = objectives.find((x) => x.id === e.objectiveId)!;
      const g = goals.find((x) => x.id === o.goalId)!;
      rows.push([student!.initials, g.area, g.description, o.description, e.date, formatEntryValue(o, e), e.source, e.description, e.storedAt, e.private && readOnly ? "" : e.notes]);
    }
    downloadFile(`${safeName(student!.initials)}_progress.csv`, toCSV(rows));
  }

  function createReport() {
    const r = newReport(studentId, goals.map((g) => g.id), period);
    saveReport(r);
    navigate({ to: "/report/$reportId", params: { reportId: r.id } });
  }

  const studentReports = reports.filter((r) => r.studentId === studentId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div>
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: student.initials }]} />
      <header className="mb-6 rounded-2xl border bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">{student.initials}</h1>
            <dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1 text-sm sm:grid-cols-4">
              <div><dt className="text-muted-foreground">Grade</dt><dd className="font-medium">{student.grade}</dd></div>
              <div><dt className="text-muted-foreground">IEP start</dt><dd className="font-medium">{fmtDate(student.iepStart)}</dd></div>
              <div><dt className="text-muted-foreground">IEP review</dt><dd className="font-medium">{fmtDate(student.iepReview)}</dd></div>
              <div><dt className="text-muted-foreground">Case manager</dt><dd className="font-medium">{student.caseManager}</dd></div>
            </dl>
          </div>
          <div className="flex flex-wrap gap-2">
            {!readOnly && <Button variant="ghost" onClick={() => setEditingStudent(true)}><Pencil className="size-4" aria-hidden="true" /> Edit student</Button>}
            <Button variant="outline" onClick={exportStudent}><Download className="size-4" aria-hidden="true" /> Export CSV</Button>
            {!readOnly && (
              <>
                <Button variant="outline" asChild>
                  <Link to="/share/$studentId" params={{ studentId }}><Share2 className="size-4" aria-hidden="true" /> Share read-only view</Link>
                </Button>
                <Button onClick={() => openData({ studentId })}><Plus className="size-4" aria-hidden="true" /> Add evidence</Button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="mb-6">
        <AtAGlance statuses={goals.flatMap((g) => goalView(g, objectives, entries, period).objectives.map((x) => x.status))} noun="objective" periodName={period.name} />
      </div>
      <Tabs defaultValue="goals">
        <TabsList className="h-auto bg-secondary p-1">
          <TabsTrigger value="goals" className="px-4 py-2 text-base">Goals ({goals.length})</TabsTrigger>
          <TabsTrigger value="evidence" className="px-4 py-2 text-base">All Evidence ({entries.length})</TabsTrigger>
          {!readOnly && <TabsTrigger value="reports" className="px-4 py-2 text-base">Reports ({studentReports.length})</TabsTrigger>}
        </TabsList>

        <TabsContent value="goals" className="mt-6 space-y-4">
          {!readOnly && (
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setGoalForm({ open: true })}><Plus className="size-4" aria-hidden="true" /> Add goal</Button>
            </div>
          )}
          {goals.length === 0 && <p className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">No goals yet. Add the first goal from the IEP.</p>}
          {goals.map((g) => {
            const v = goalView(g, objectives, entries, period);
            return (
              <article key={g.id} className="rounded-2xl border bg-card p-5" aria-labelledby={`goal-h-${g.id}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-accent px-2 py-0.5 text-sm font-semibold text-accent-foreground">{g.area}</span>
                      <StatusBadge status={v.status} explain={explainGoal(v)} />
                      <span className="text-xs text-muted-foreground">Goal status = its lowest objective</span>
                    </div>
                    <h2 id={`goal-h-${g.id}`} className="mt-2 text-lg font-semibold">
                      <Link to="/goal/$goalId" params={{ goalId: g.id }} className="underline-offset-4 hover:text-primary hover:underline">
                        {g.description}
                      </Link>
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {!readOnly && (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => setGoalForm({ open: true, goal: g })} aria-label={`Edit ${g.area} goal`}>
                          <Pencil className="size-4" aria-hidden="true" /> Edit
                        </Button>
                        <Button size="sm" onClick={() => setStatementGoal(g)}>
                          <FileText className="size-4" aria-hidden="true" /> Generate progress statement
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setObjForm({ open: true, goalId: g.id })}>
                          <Plus className="size-4" aria-hidden="true" /> Add objective
                        </Button>
                      </>
                    )}
                    <Button size="sm" variant="outline" asChild><Link to="/goal/$goalId" params={{ goalId: g.id }}>Open goal</Link></Button>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <h3 className="text-sm font-semibold text-muted-foreground">Objectives ({v.objectives.length})</h3>
                  {v.objectives.map(({ o, entries: oe, check }, i) => (
                    <ObjectivePanel key={o.id} n={i + 1} objective={o} entries={oe} check={check} readOnly={readOnly}
                      studentInitials={student.initials} onEdit={() => setObjForm({ open: true, goalId: g.id, objective: o })} />
                  ))}
                  {v.objectives.length === 0 && <p className="text-sm text-muted-foreground">No objectives yet. Add the short-term steps toward this goal.</p>}
                </div>
              </article>
            );
          })}
        </TabsContent>

        <TabsContent value="evidence" className="mt-6">
          <EvidenceList goals={goals} objectives={objectives} entries={entries} readOnly={readOnly} />
        </TabsContent>

        {!readOnly && (
          <TabsContent value="reports" className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-accent/50 p-5">
              <div>
                <h2 className="text-lg font-semibold">Progress reports</h2>
                <p className="text-muted-foreground">Built only from your recorded data. You review and edit every word.</p>
              </div>
              <Button size="lg" onClick={createReport} disabled={!goals.length}><FilePlus2 className="size-5" aria-hidden="true" /> Create progress report</Button>
            </div>
            {studentReports.length === 0 ? (
              <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">No reports yet.</p>
            ) : (
              <ul className="divide-y rounded-2xl border bg-card">
                {studentReports.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <Link to="/report/$reportId" params={{ reportId: r.id }} className="font-semibold text-primary underline-offset-4 hover:underline">{r.title}</Link>
                      <p className="text-sm text-muted-foreground">
                        {fmtDate(r.start)} – {fmtDate(r.end)} · {r.goalIds.length} {r.goalIds.length === 1 ? "goal" : "goals"} · {r.status === "draft" ? "Draft" : "Final"} · Updated {fmtDate(r.updatedAt)}
                      </p>
                    </div>
                    <Button variant="ghost" size="icon" aria-label={`Delete ${r.title}`} onClick={() => confirm("Delete this report?") && deleteReport(r.id)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        )}
      </Tabs>
      <GoalForm
        open={goalForm.open}
        goal={goalForm.goal}
        studentId={studentId}
        onClose={() => setGoalForm({ open: false })}
        onCreated={(id) => navigate({ to: "/goal/$goalId", params: { goalId: id } })}
      />
      {statementGoal && <StatementDialog goal={statementGoal} open onClose={() => setStatementGoal(null)} />}
      <StudentForm open={editingStudent} student={student} onClose={() => setEditingStudent(false)} />
      <ObjectiveForm open={objForm.open} objective={objForm.objective} goalId={objForm.goalId ?? ""} onClose={() => setObjForm({ open: false })} />
    </div>
  );
}

function EvidenceList({ goals, objectives, entries, readOnly }: { goals: Goal[]; objectives: Objective[]; entries: Entry[]; readOnly: boolean }) {
  const [goalF, setGoalF] = useState("all");
  const [srcF, setSrcF] = useState("all");
  const goalOf = (e: Entry) => objectives.find((o) => o.id === e.objectiveId)?.goalId;
  const rows = sortByDate(entries).reverse().filter((e) => (goalF === "all" || goalOf(e) === goalF) && (srcF === "all" || e.source === srcF));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="w-72">
          <label htmlFor="ev-goal" className="mb-1 block text-sm font-medium">Goal</label>
          <NativeSelect id="ev-goal" value={goalF} onChange={(e) => setGoalF(e.target.value)}>
            <option value="all">All goals</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.area}: {g.description.slice(0, 40)}…</option>)}
          </NativeSelect>
        </div>
        <div className="w-64">
          <label htmlFor="ev-src" className="mb-1 block text-sm font-medium">Evidence source</label>
          <NativeSelect id="ev-src" value={srcF} onChange={(e) => setSrcF(e.target.value)}>
            <option value="all">All sources</option>
            {SOURCES.map((s) => <option key={s}>{s}</option>)}
          </NativeSelect>
        </div>
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">{rows.length} entries</p>
      <ul className="divide-y rounded-2xl border bg-card">
        {rows.map((e) => {
          const o = objectives.find((x) => x.id === e.objectiveId)!;
          const g = goals.find((x) => x.id === o.goalId)!;
          return (
            <li key={e.id} className="grid gap-2 p-4 sm:grid-cols-[8rem_1fr_auto] sm:items-start">
              <span className="font-medium">{fmtDate(e.date)}</span>
              <div>
                <p><span className="font-semibold">{g.area}:</span> {formatEntryValue(o, e)}</p>
                <p className="text-sm text-muted-foreground">{o.description}{e.description ? ` · ${e.description}` : ""}</p>
                {e.notes && (!readOnly || !e.private) && <p className="text-sm text-muted-foreground">Note: {e.notes}</p>}
              </div>
              <SourceTag source={e.source} />
            </li>
          );
        })}
        {rows.length === 0 && <li className="p-8 text-center text-muted-foreground">No entries match these filters.</li>}
      </ul>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet, HelpCircle, Lock, Sheet, Upload, UserRoundX } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { fmtDate, todayISO } from "@/lib/dates";
import {
  FIELDS, REQUIRED, analyze, looksLikeName, rankObjectives, scrubNames, suggestMapping, toInitials, toRecords,
  type Answers, type FieldKey, type Mapping, type Question,
} from "@/lib/importer";
import { formatEntryValue } from "@/lib/stats";
import { resultHelp } from "@/lib/measure";
import { downloadFile, toCSV } from "@/lib/csv";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/Field";
import { Crumbs } from "@/components/Crumbs";

export const Route = createFileRoute("/import")({
  head: () => ({
    meta: [
      { title: "Import data — Progress Path" },
      { name: "description", content: "Bring progress data in from a CSV or Excel spreadsheet, with column matching and a preview." },
      { property: "og:title", content: "Import data — Progress Path" },
      { property: "og:description", content: "Bring progress data in from a CSV or Excel spreadsheet, with column matching and a preview." },
    ],
  }),
  component: ImportPage,
});

type Step = "source" | "map" | "questions" | "review" | "done";
const STEPS: [Step, string][] = [["source", "Choose file"], ["map", "Match columns"], ["questions", "Questions for you"], ["review", "Preview & confirm"], ["done", "Done"]];

function ImportPage() {
  const role = useStore((s) => s.role);
  const students = useStore((s) => s.students);
  const goals = useStore((s) => s.goals);
  const objectives = useStore((s) => s.objectives);
  const saveEntry = useStore((s) => s.saveEntry);
  const setUnavailable = useStore((s) => s.setUnavailable);
  const [step, setStep] = useState<Step>("source");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Mapping>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState("");
  const [imported, setImported] = useState<{ count: number; studentIds: string[] }>({ count: 0, studentIds: [] });
  const fileRef = useRef<HTMLInputElement>(null);

  const recs = useMemo(() => toRecords(rows, mapping), [rows, mapping]);
  const result = useMemo(() => analyze(recs, { students, goals, objectives }, answers, fileName), [recs, students, goals, objectives, answers, fileName]);
  // Full names in the student column, hidden everywhere on screen.
  const studentCol = mapping.indexOf("student");
  const names = useMemo(() => (studentCol < 0 ? [] : [...new Set(rows.map((r) => r[studentCol]?.trim() ?? "").filter(looksLikeName))]), [rows, studentCol]);

  if (role !== "case_manager") {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-semibold">Import is for case managers</h1>
        <p className="mt-2 text-muted-foreground">You're viewing as a read-only educator. Switch roles in Settings.</p>
        <Button asChild className="mt-6"><Link to="/settings">Go to Settings</Link></Button>
      </div>
    );
  }

  function load(name: string, table: string[][]) {
    const clean = table.filter((r) => r.some((c) => String(c).trim()));
    if (clean.length < 2) return setError("That sheet needs a heading row and at least one row of data.");
    setError("");
    setFileName(name);
    setHeaders(clean[0].map((h, i) => String(h).trim() || `Column ${i + 1}`));
    setRows(clean.slice(1).map((r) => clean[0].map((_, i) => String(r[i] ?? ""))));
    setMapping(suggestMapping(clean[0].map(String)));
    setAnswers({});
    setStep("map");
  }

  async function onFile(file: File) {
    try {
      // Read here in the browser; the file never leaves this computer.
      const XLSX = await import("xlsx");
      // CSV cells are kept exactly as written, so "7/10" stays a score instead of becoming a date.
      const csv = /\.csv$/i.test(file.name) || file.type === "text/csv";
      const wb = csv ? XLSX.read(await file.text(), { type: "string", raw: true }) : XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      load(file.name, XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, dateNF: "yyyy-mm-dd", defval: "" }));
    } catch {
      setError("We couldn't read that file. Save it as .csv or .xlsx and try again.");
    }
  }

  function template() {
    downloadFile("progress-path-import-template.csv", toCSV([
      ["Student initials", "Objective", "Date", "Value", "Notes", "Description of evidence", "Evidence source", "Where it is stored"],
      ["JM", "Will read a grade-level passage at 70 words correct per minute.", todayISO(), "64", "", "1-minute timed reading", "Curriculum-based measure", "Data binder, tab 2"],
      ["JM", "Will answer literal comprehension questions correctly.", todayISO(), "7/10", "", "Exit ticket", "Work sample", ""],
    ]));
  }

  function doImport() {
    for (const r of result.ready) saveEntry(r.entry);
    const ids = [...new Set(result.ready.map((r) => r.studentId))];
    setImported({ count: result.ready.length, studentIds: ids });
    toast.success(`${result.ready.length} entries imported`);
    // Forget the file contents once imported.
    setRows([]); setHeaders([]); setAnswers({});
    setStep("done");
  }

  function reset() {
    setStep("source"); setHeaders([]); setRows([]); setAnswers({}); setFileName(""); setError("");
    if (fileRef.current) fileRef.current.value = "";
  }

  const answer = (id: string, v: string) => setAnswers((a) => ({ ...a, [id]: v }));
  const mappedFields = mapping.filter((m) => m !== "ignore");
  const duplicate = new Set(mappedFields).size !== mappedFields.length;
  const missing = REQUIRED.filter((k) => !mapping.includes(k));
  /** What a cell looks like on screen: full student names are never shown. */
  const shown = (c: string, col: number) => (col === studentCol && looksLikeName(c) ? `Name hidden → ${toInitials(c)}` : names.length ? scrubNames(c, names) : c);
  const nextAfterMap = () => setStep(result.questions.length ? "questions" : "review");

  return (
    <div className="space-y-6">
      <Crumbs items={[{ label: "Caseload", to: "/" }, { label: "Import data" }]} />
      <div>
        <h1 className="text-3xl font-bold">Import data</h1>
        <p className="mt-1 text-muted-foreground">Bring evidence in from a spreadsheet. Nothing is saved until you confirm.</p>
      </div>
      <ol className="flex flex-wrap gap-2" aria-label="Steps">
        {STEPS.map(([k, t], i) => (
          <li key={k} aria-current={step === k ? "step" : undefined}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium ${step === k ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
            {i + 1}. {t}
          </li>
        ))}
      </ol>

      {step === "source" && (
        <section className="space-y-5">
          <p className="flex items-start gap-2 rounded-xl border bg-card p-4 text-sm">
            <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Your file is read here in your browser. It is not uploaded or sent to any other service. Full student names are changed to initials and are never saved.</span>
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border bg-card p-6">
              <FileSpreadsheet className="size-8 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-xl font-semibold">Upload a spreadsheet</h2>
              <p className="mt-1 text-muted-foreground">A .csv or .xlsx file. The first row should be column headings, with one result per row.</p>
              <label htmlFor="file" className="mt-4 block text-base font-medium">Choose file</label>
              <Input id="file" ref={fileRef} type="file" accept=".csv,.xlsx,.xls,text/csv" className="mt-1 h-11 cursor-pointer text-base"
                onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
              <Button variant="link" className="mt-2 px-0" onClick={template}><Download className="size-4" aria-hidden="true" /> Download a blank template</Button>
            </div>
            <div className="rounded-2xl border bg-card p-6">
              <Sheet className="size-8 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-xl font-semibold">Google Sheets</h2>
              <p className="mt-1 text-muted-foreground">Import straight from a sheet in your Google Drive.</p>
              <Button variant="outline" className="mt-4" onClick={() => setUnavailable(true, "You can upload a .csv or .xlsx file instead.")}>Import from Google Sheets</Button>
            </div>
          </div>
          {error && <p className="font-medium text-destructive" role="alert">{error}</p>}
        </section>
      )}

      {step === "map" && (
        <section className="space-y-5">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="text-xl font-semibold">Match columns: {fileName}</h2>
            <p className="text-muted-foreground">
              Showing the first {Math.min(10, rows.length)} of {rows.length} rows. Under each heading, choose what the column holds.
              Date, objective and value are needed; if there's no student column we'll ask which student the file is for.
            </p>
            {names.length > 0 && (
              <p className="mt-3 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3 text-sm text-warning">
                <UserRoundX className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {names.length} full student {names.length === 1 ? "name was" : "names were"} found. {names.length === 1 ? "It is" : "They are"} hidden here, changed to initials, and removed from notes and descriptions. Names are never saved.
              </p>
            )}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Spreadsheet preview with column matching</caption>
                <thead>
                  <tr className="border-b bg-muted/50">
                    {headers.map((h) => <th key={h} scope="col" className="p-2 align-bottom">{h}</th>)}
                  </tr>
                  <tr className="border-b">
                    {headers.map((h, i) => (
                      <td key={h} className="p-2">
                        <label htmlFor={`map-${i}`} className="sr-only">What column “{h}” holds</label>
                        <NativeSelect id={`map-${i}`} className="h-9 min-w-40 text-sm" value={mapping[i]}
                          onChange={(e) => { setMapping(mapping.map((m, j) => (j === i ? (e.target.value as FieldKey | "ignore") : m))); setAnswers({}); }}>
                          <option value="ignore">Ignore</option>
                          {(Object.keys(FIELDS) as FieldKey[]).map((k) => <option key={k} value={k}>{FIELDS[k]}{REQUIRED.includes(k) ? " *" : ""}</option>)}
                        </NativeSelect>
                      </td>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 10).map((r, i) => (
                    <tr key={i} className="border-b last:border-0">
                      {r.map((c, j) => <td key={j} className="max-w-64 truncate p-2">{shown(c, j)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {missing.length > 0 && <p className="font-medium text-destructive" role="alert">Match a column to: {missing.map((k) => FIELDS[k]).join(", ")}.</p>}
          {duplicate && <p className="font-medium text-destructive" role="alert">Each field can only be matched to one column.</p>}
          <div className="flex gap-2">
            <Button variant="outline" onClick={reset}>Back</Button>
            <Button size="lg" disabled={missing.length > 0 || duplicate} onClick={nextAfterMap}>Next</Button>
          </div>
        </section>
      )}

      {step === "questions" && (
        <section className="space-y-5">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="flex items-center gap-2 text-xl font-semibold"><HelpCircle className="size-5 text-primary" aria-hidden="true" /> Questions for you</h2>
            <p className="text-muted-foreground">
              We couldn't be sure about these, so we're asking instead of guessing. Answer each one or skip those rows.
              New questions can appear as you answer (for example, once a student is chosen we can match their objectives).
            </p>
          </div>
          {result.questions.length === 0 ? (
            <p className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-soft p-4 font-medium text-success">
              <CheckCircle2 className="size-5" aria-hidden="true" /> All questions answered.
            </p>
          ) : (
            <ul className="space-y-3">
              {result.questions.map((q) => (
                <li key={q.id} className="rounded-xl border bg-card p-4">
                  <QuestionField q={q} answers={answers} onAnswer={answer} ctx={{ students, goals, objectives }} />
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={() => setStep("map")}>Back</Button>
            <Button size="lg" disabled={result.questions.length > 0} onClick={() => setStep("review")}>Next: preview</Button>
            {result.questions.length > 0 && <span className="text-sm text-muted-foreground" aria-live="polite">{result.questions.length} still to answer</span>}
          </div>
        </section>
      )}

      {step === "review" && (
        <section className="space-y-5">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="text-xl font-semibold">Preview: {result.ready.length} {result.ready.length === 1 ? "entry" : "entries"} will be added</h2>
            <p className="text-muted-foreground">
              {result.skipped.length > 0 && `${result.skipped.length} ${result.skipped.length === 1 ? "row" : "rows"} skipped. `}
              {result.namesConverted > 0 && `${result.namesConverted} full ${result.namesConverted === 1 ? "name" : "names"} changed to initials. `}
              Check the list, then confirm.
            </p>
            <div className="mt-4 max-h-[28rem] overflow-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Entries that will be imported</caption>
                <thead className="sticky top-0 bg-card">
                  <tr className="border-b">
                    <th scope="col" className="p-2">Row</th>
                    <th scope="col" className="p-2">Student</th>
                    <th scope="col" className="p-2">Objective</th>
                    <th scope="col" className="p-2">Date</th>
                    <th scope="col" className="p-2">Value</th>
                    <th scope="col" className="p-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {result.ready.map(({ row, entry, studentId }) => {
                    const o = objectives.find((x) => x.id === entry.objectiveId)!;
                    return (
                      <tr key={row} className="border-b last:border-0 align-top">
                        <td className="p-2 text-muted-foreground">{row + 2}</td>
                        <td className="p-2 font-medium">{students.find((s) => s.id === studentId)?.initials}</td>
                        <td className="p-2">{o.description}</td>
                        <td className="whitespace-nowrap p-2">{fmtDate(entry.date)}</td>
                        <td className="p-2">{formatEntryValue(o, { ...entry, id: "" })}</td>
                        <td className="p-2 text-muted-foreground">{entry.notes || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(Object.keys(answers).length || result.skipped.length ? "questions" : "map")}>Back</Button>
            <Button size="lg" disabled={!result.ready.length} onClick={doImport}>Confirm import of {result.ready.length}</Button>
          </div>
        </section>
      )}

      {step === "done" && (
        <section className="rounded-2xl border bg-card p-8 text-center">
          <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden="true" />
          <h2 className="mt-3 text-2xl font-semibold">{imported.count} entries imported</h2>
          <p className="mt-1 text-muted-foreground">They now appear in each objective's table and graph, and statuses are updated.</p>
          <ul className="mt-5 flex flex-wrap justify-center gap-2">
            {imported.studentIds.map((id) => (
              <li key={id}>
                <Button variant="outline" asChild><Link to="/student/$studentId" params={{ studentId: id }}>Open {students.find((s) => s.id === id)?.initials}</Link></Button>
              </li>
            ))}
          </ul>
          <Button className="mt-6" onClick={reset}><Upload className="size-4" aria-hidden="true" /> Import another file</Button>
        </section>
      )}
    </div>
  );
}

function QuestionField({ q, answers, onAnswer, ctx }: {
  q: Question; answers: Answers; onAnswer: (id: string, v: string) => void;
  ctx: { students: { id: string; initials: string }[]; goals: { id: string; studentId: string }[]; objectives: import("@/lib/types").Objective[] };
}) {
  const id = `q-${q.id.replace(/\W+/g, "-")}`;
  const rowsText = (rows: number[]) => `${rows.length} ${rows.length === 1 ? "row" : "rows"} (row ${rows.slice(0, 5).map((r) => r + 2).join(", ")}${rows.length > 5 ? "…" : ""})`;
  const skip = <Button variant="ghost" size="sm" onClick={() => onAnswer(q.id, "skip")}>Skip {"rows" in q && q.rows.length > 1 ? "these rows" : "this row"}</Button>;

  if (q.kind === "student") {
    return (
      <div className="space-y-2">
        <label htmlFor={id} className="block font-medium">Which student is this? <span className="font-normal text-muted-foreground">{q.label} — {rowsText(q.rows)}</span></label>
        {q.fromName && <p className="text-sm text-muted-foreground">This cell had a full name. Only initials are kept.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect id={id} className="w-56" value="" onChange={(e) => e.target.value && onAnswer(q.id, e.target.value)}>
            <option value="">Choose a student…</option>
            {ctx.students.map((s) => <option key={s.id} value={s.id}>{s.initials}{s.id === q.suggestion ? " (same initials)" : ""}</option>)}
          </NativeSelect>
          {skip}
        </div>
      </div>
    );
  }
  if (q.kind === "objective") {
    const student = ctx.students.find((s) => s.id === q.studentId);
    const objs = ctx.objectives.filter((o) => ctx.goals.some((g) => g.id === o.goalId && g.studentId === q.studentId));
    return (
      <div className="space-y-2">
        <label htmlFor={id} className="block font-medium">
          Which of {student?.initials}'s objectives is {q.raw ? <>“{q.raw}”</> : "this (no objective given)"}? <span className="font-normal text-muted-foreground">{rowsText(q.rows)}</span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect id={id} className="max-w-xl" value="" onChange={(e) => e.target.value && onAnswer(q.id, e.target.value)}>
            <option value="">Choose an objective…</option>
            {rankObjectives(q.raw, objs).map((o) => <option key={o.id} value={o.id}>{o.description} ({o.unit})</option>)}
          </NativeSelect>
          {skip}
        </div>
      </div>
    );
  }
  if (q.kind === "date") {
    return (
      <div className="space-y-2">
        <label htmlFor={id} className="block font-medium">
          What date is row {q.row + 2}? <span className="font-normal text-muted-foreground">{q.raw ? `We can't read “${q.raw}”.` : "The date is missing."}</span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Input id={id} type="date" className="h-10 w-48" defaultValue="" onChange={(e) => /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && onAnswer(q.id, e.target.value)} />
          {skip}
        </div>
      </div>
    );
  }
  const o = ctx.objectives.find((x) => x.id === q.objectiveId)!;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block font-medium">
        What is the value for row {q.row + 2}, in {o.unit}? <span className="font-normal text-muted-foreground">{q.reason}</span>
      </label>
      <p className="text-sm text-muted-foreground">Objective: {o.description} · {resultHelp(o)}</p>
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("v"); if (v) onAnswer(q.id, String(v)); }}>
        <Input id={id} name="v" className="h-10 w-48" placeholder={o.method === "trials" ? "e.g. 8/10" : o.method === "rubric" ? "1 to 4" : "a number"} />
        <Button type="submit" variant="outline" size="sm">Use this value</Button>
        {skip}
      </form>
      {answers[q.id] && answers[q.id] !== "skip" && <p className="text-sm text-destructive" role="alert">“{answers[q.id]}” still doesn't fit. Try again.</p>}
    </div>
  );
}

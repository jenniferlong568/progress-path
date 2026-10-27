import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Sheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { addDaysISO, todayISO } from "@/lib/dates";
import { FIELDS, suggestMapping, toRecords, validate, type FieldKey, type Mapping, type Rec } from "@/lib/importer";
import { downloadFile, toCSV } from "@/lib/csv";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/Field";
import { Crumbs } from "@/components/Crumbs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/import")({
  head: () => ({
    meta: [
      { title: "Import data — Progress Path" },
      { name: "description", content: "Bring progress data in from a CSV or Excel spreadsheet, with preview and column matching." },
      { property: "og:title", content: "Import data — Progress Path" },
      { property: "og:description", content: "Bring progress data in from a CSV or Excel spreadsheet, with preview and column matching." },
    ],
  }),
  component: ImportPage,
});

type Step = "source" | "map" | "check" | "done";
const STEPS: [Step, string][] = [["source", "Choose file"], ["map", "Preview & match columns"], ["check", "Check rows"], ["done", "Done"]];

function ImportPage() {
  const role = useStore((s) => s.role);
  const students = useStore((s) => s.students);
  const goals = useStore((s) => s.goals);
  const objectives = useStore((s) => s.objectives);
  const saveEntry = useStore((s) => s.saveEntry);
  const [step, setStep] = useState<Step>("source");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Mapping>([]);
  const [recs, setRecs] = useState<Rec[]>([]);
  const [error, setError] = useState("");
  const [sheetsOpen, setSheetsOpen] = useState(false);
  const [imported, setImported] = useState<{ count: number; studentIds: string[] }>({ count: 0, studentIds: [] });
  const fileRef = useRef<HTMLInputElement>(null);

  const checked = useMemo(() => recs.map((r) => validate(r, students, goals, objectives, fileName)), [recs, students, goals, objectives, fileName]);
  const ready = checked.filter((c) => c.entry);
  const problems = checked.map((c, i) => ({ ...c, i })).filter((c) => !c.entry);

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
    if (clean.length < 2) return setError("That sheet needs a header row and at least one row of data.");
    setError("");
    setFileName(name);
    setHeaders(clean[0].map((h, i) => String(h).trim() || `Column ${i + 1}`));
    setRows(clean.slice(1).map((r) => clean[0].map((_, i) => String(r[i] ?? ""))));
    setMapping(suggestMapping(clean[0].map(String)));
    setStep("map");
  }

  async function onFile(file: File) {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const table = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, dateNF: "yyyy-mm-dd", defval: "" });
      load(file.name, table);
    } catch {
      setError("We couldn't read that file. Save it as .csv or .xlsx and try again.");
    }
  }

  function demoSheet(kind: number) {
    const objs = objectives.filter((o) => o.method !== "observation").slice(kind * 3, kind * 3 + 3);
    const body: string[][] = [];
    objs.forEach((o, n) => {
      const st = students.find((s) => goals.some((g) => g.id === o.goalId && g.studentId === s.id))!;
      for (let k = 0; k < 3; k++) {
        const v = o.method === "percentage" ? `${6 + k}/10` : o.method === "rating" ? String(Math.min(4, 2 + (k % 3))) : String(Math.round((o.baseline ?? 0) + ((o.target ?? 0) - (o.baseline ?? 0)) * (0.5 + k * 0.1)));
        body.push([st.initials, o.description, addDaysISO(todayISO(), -(9 - n * 3 - k)), v, k % 2 ? "Work sample" : "Teacher observation", "Data sheet from Google Sheets", ""]);
      }
    });
    body.push(["ZZ", "Unknown objective", "13/45/2024", "7", "Other", "Row with problems to show validation", ""]);
    load(SHEETS[kind], [["Student", "Objective", "Date", "Score", "Source", "What was collected", "Comments"], ...body]);
    setSheetsOpen(false);
    toast.success("Sample sheet loaded (simulated)");
  }

  function template() {
    downloadFile("progress-path-import-template.csv", toCSV([
      ["Student initials", "Objective", "Date", "Result", "Evidence source", "Description of evidence", "Where it is stored", "Notes"],
      ["JM", "Will read a grade-level passage at 70 words correct per minute.", todayISO(), "64", "Curriculum-based measure", "1-minute timed reading", "Data binder, tab 2", ""],
      ["JM", "Will answer literal comprehension questions with 80% accuracy.", todayISO(), "7/10", "Classroom assessment", "Exit ticket", "", ""],
    ]));
  }

  function doImport() {
    for (const c of ready) saveEntry(c.entry!);
    const ids = [...new Set(ready.map((c) => c.studentId!))];
    setImported({ count: ready.length, studentIds: ids });
    toast.success(`${ready.length} entries imported`);
    setStep("done");
  }

  function reset() {
    setStep("source"); setHeaders([]); setRows([]); setRecs([]); setFileName(""); setError("");
    if (fileRef.current) fileRef.current.value = "";
  }

  const editRec = (i: number, k: FieldKey, v: string) => setRecs((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const mapped = (k: FieldKey) => mapping.includes(k);
  const missing = (["student", "date", "result"] as FieldKey[]).filter((k) => !mapped(k));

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
        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border bg-card p-6">
            <FileSpreadsheet className="size-8 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-xl font-semibold">Upload a CSV or Excel file</h2>
            <p className="mt-1 text-muted-foreground">The first row should be column headings. One row per result.</p>
            <label htmlFor="file" className="mt-4 block text-base font-medium">Choose file</label>
            <Input id="file" ref={fileRef} type="file" accept=".csv,.xlsx,.xls,text/csv" className="mt-1 h-11 cursor-pointer text-base"
              onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            <Button variant="link" className="mt-2 px-0" onClick={template}><Download className="size-4" aria-hidden="true" /> Download a template CSV</Button>
          </div>
          <div className="rounded-2xl border bg-card p-6">
            <Sheet className="size-8 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-xl font-semibold">Google Sheets</h2>
            <p className="mt-1 text-muted-foreground">Pick a sheet from your Google Drive.</p>
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-warning/30 bg-warning-soft px-3 py-1 text-sm font-medium text-warning">
              <AlertTriangle className="size-4" aria-hidden="true" /> Demo only — Google Sheets connection is simulated in this prototype.
            </p>
            <Button variant="outline" className="mt-4 block" onClick={() => setSheetsOpen(true)}>Connect Google Sheets</Button>
          </div>
          {error && <p className="font-medium text-destructive md:col-span-2" role="alert">{error}</p>}
        </section>
      )}

      {step === "map" && (
        <section className="space-y-5">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="text-xl font-semibold">Preview: {fileName}</h2>
            <p className="text-muted-foreground">First {Math.min(10, rows.length)} of {rows.length} rows. Under each heading, choose what that column contains.</p>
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
                        <label htmlFor={`map-${i}`} className="sr-only">Field for column {h}</label>
                        <NativeSelect id={`map-${i}`} className="h-9 min-w-40 text-sm" value={mapping[i]}
                          onChange={(e) => setMapping(mapping.map((m, j) => (j === i ? (e.target.value as FieldKey | "ignore") : m)))}>
                          <option value="ignore">Ignore</option>
                          {(Object.keys(FIELDS) as FieldKey[]).map((k) => <option key={k} value={k}>{FIELDS[k]}</option>)}
                        </NativeSelect>
                      </td>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 10).map((r, i) => (
                    <tr key={i} className="border-b last:border-0">
                      {r.map((c, j) => <td key={j} className="max-w-64 truncate p-2">{c}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {missing.length > 0 && <p className="font-medium text-destructive" role="alert">Match a column to: {missing.map((k) => FIELDS[k]).join(", ")}.</p>}
          {new Set(mapping.filter((m) => m !== "ignore")).size !== mapping.filter((m) => m !== "ignore").length && (
            <p className="font-medium text-destructive" role="alert">Each field can only be matched to one column.</p>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={reset}>Back</Button>
            <Button size="lg" disabled={missing.length > 0 || new Set(mapping.filter((m) => m !== "ignore")).size !== mapping.filter((m) => m !== "ignore").length}
              onClick={() => { setRecs(toRecords(rows, mapping)); setStep("check"); }}>
              Next: check rows
            </Button>
          </div>
        </section>
      )}

      {step === "check" && (
        <section className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-success-soft p-5 text-success">
              <CheckCircle2 className="size-7" aria-hidden="true" />
              <p className="text-lg font-semibold">{ready.length} {ready.length === 1 ? "row" : "rows"} ready to import</p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-5 text-warning">
              <AlertTriangle className="size-7" aria-hidden="true" />
              <p className="text-lg font-semibold">{problems.length} {problems.length === 1 ? "row has" : "rows have"} problems</p>
            </div>
          </div>
          {problems.length > 0 && (
            <div className="rounded-2xl border bg-card p-5">
              <h2 className="text-xl font-semibold">Fix or skip these rows</h2>
              <p className="text-muted-foreground">Edit a value to fix it — the row moves to “ready” once it's valid. Rows left here are skipped.</p>
              <ul className="mt-4 space-y-3">
                {problems.map((p) => (
                  <li key={p.i} className="rounded-xl border p-3">
                    <p className="text-sm font-semibold">Row {p.i + 2}</p>
                    <ul className="mt-1 list-disc pl-5 text-sm text-destructive">
                      {p.problems.map((m) => <li key={m}>{m}</li>)}
                    </ul>
                    <div className="mt-3 grid gap-2 sm:grid-cols-4">
                      {(["student", "objective", "date", "result"] as FieldKey[]).map((k) => (
                        <div key={k}>
                          <label htmlFor={`fix-${p.i}-${k}`} className="block text-xs font-medium text-muted-foreground">{FIELDS[k]}</label>
                          {k === "student" ? (
                            <NativeSelect id={`fix-${p.i}-${k}`} className="h-9 text-sm" value={students.some((s) => s.initials === p.rec.student) ? p.rec.student : ""} onChange={(e) => editRec(p.i, k, e.target.value)}>
                              <option value="">{p.rec.student || "Choose…"}</option>
                              {students.map((s) => <option key={s.id} value={s.initials}>{s.initials}</option>)}
                            </NativeSelect>
                          ) : k === "objective" && p.studentId ? (
                            <NativeSelect id={`fix-${p.i}-${k}`} className="h-9 text-sm" value={p.rec.objective} onChange={(e) => editRec(p.i, k, e.target.value)}>
                              <option value={p.rec.objective}>{p.rec.objective.slice(0, 40) || "Choose…"}</option>
                              {objectives.filter((o) => goals.some((g) => g.id === o.goalId && g.studentId === p.studentId)).map((o) => (
                                <option key={o.id} value={o.id}>{o.description.slice(0, 60)}</option>
                              ))}
                            </NativeSelect>
                          ) : (
                            <Input id={`fix-${p.i}-${k}`} className="h-9 text-sm" value={p.rec[k]} onChange={(e) => editRec(p.i, k, e.target.value)} />
                          )}
                        </div>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep("map")}>Back</Button>
            <Button size="lg" disabled={!ready.length} onClick={doImport}>
              Import {ready.length} {ready.length === 1 ? "row" : "rows"}{problems.length ? ` and skip ${problems.length}` : ""}
            </Button>
          </div>
        </section>
      )}

      {step === "done" && (
        <section className="rounded-2xl border bg-card p-8 text-center">
          <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden="true" />
          <h2 className="mt-3 text-2xl font-semibold">{imported.count} entries imported</h2>
          <p className="mt-1 text-muted-foreground">They now appear in each objective's table and graph.</p>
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

      <Dialog open={sheetsOpen} onOpenChange={setSheetsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Choose a Google Sheet</DialogTitle>
            <DialogDescription>Demo only — Google Sheets connection is simulated in this prototype. These sheets contain sample data.</DialogDescription>
          </DialogHeader>
          <ul className="space-y-2">
            {SHEETS.map((name, i) => (
              <li key={name}>
                <button className="flex w-full items-center gap-3 rounded-lg border p-3 text-left hover:border-primary hover:bg-accent" onClick={() => demoSheet(i)}>
                  <Sheet className="size-5 text-success" aria-hidden="true" />
                  <span className="font-medium">{name}</span>
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const SHEETS = ["Room 12 — weekly data log", "Reading & math probes (fall)", "Behavior tally sheet"];

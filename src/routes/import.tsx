import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { parseLooseDate } from "@/lib/dates";
import { SOURCES, type Entry, type Source } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/Field";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/import")({
  head: () => ({
    meta: [
      { title: "Import data — GoalPost" },
      { name: "description", content: "Import progress data from CSV, Excel or (simulated) Google Sheets." },
      { property: "og:title", content: "Import data — GoalPost" },
      { property: "og:description", content: "Import progress data from CSV, Excel or (simulated) Google Sheets." },
    ],
  }),
  component: ImportPage,
});

const FIELDS = ["ignore", "student", "goal", "date", "result", "source", "notes"] as const;
type F = (typeof FIELDS)[number];
const FIELD_LABELS: Record<F, string> = { ignore: "Ignore", student: "Student name", goal: "Goal", date: "Date", result: "Result", source: "Evidence source", notes: "Notes" };

function parseCSV(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cur = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

function suggest(h: string): F {
  const s = h.toLowerCase();
  if (/student|name/.test(s)) return "student";
  if (/goal|area|skill/.test(s)) return "goal";
  if (/date|day/.test(s)) return "date";
  if (/result|score|value|wcpm|count|%|percent/.test(s)) return "result";
  if (/source|evidence/.test(s)) return "source";
  if (/note|comment/.test(s)) return "notes";
  return "ignore";
}

function ImportPage() {
  const students = useStore((s) => s.students);
  const goals = useStore((s) => s.goals);
  const addEntries = useStore((s) => s.addEntries);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [map, setMap] = useState<F[]>([]);
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const [sheets, setSheets] = useState(false);
  const [done, setDone] = useState<{ n: number; ids: string[] } | null>(null);
  const [fileName, setFileName] = useState("");

  function load(data: string[][], name: string) {
    if (data.length < 2) { toast.error("That file has no data rows."); return; }
    setHeaders(data[0]); setRows(data.slice(1)); setMap(data[0].map(suggest)); setSkip(new Set()); setDone(null); setFileName(name);
  }
  async function onFile(f: File) {
    if (/\.xlsx?$/i.test(f.name)) {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await f.arrayBuffer());
      const data = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false });
      load(data.map((r) => r.map((c) => (c == null ? "" : String(c)))), f.name);
    } else load(parseCSV(await f.text()), f.name);
  }
  function fakeSheet(n: number) {
    const picks = [["Maya R.", "Reading", "95"], ["Jonah T.", "Math", "8/10"], ["Diego M.", "Behavior", "3"], ["Sam Z.", "Reading", "40"]];
    const data = [["Student", "Goal area", "Date", "Score", "Evidence", "Comments"]];
    for (let i = 0; i < 6 + n; i++) {
      const p = picks[i % picks.length];
      data.push([p[0], p[1], i === 3 ? "someday" : `10/${(i % 20) + 1}/2026`, p[2], "Work sample", "From Google Sheet"]);
    }
    load(data, `Google Sheet ${n + 1}`); setSheets(false);
  }

  const col = (f: F) => map.indexOf(f);
  const checked = useMemo(() => rows.map((r) => {
    const problems: string[] = [];
    const sName = (r[col("student")] ?? "").trim().toLowerCase();
    const st = students.find((s) => s.name.toLowerCase() === sName || s.name.toLowerCase().startsWith(sName.split(" ")[0] + " ") && sName.length > 1);
    if (!st) problems.push(`Unknown student "${r[col("student")] ?? ""}"`);
    const gText = (r[col("goal")] ?? "").trim().toLowerCase();
    const g = st && goals.find((x) => x.studentId === st.id && gText && (x.area.toLowerCase() === gText || x.description.toLowerCase().includes(gText)));
    if (st && !g) problems.push(`No matching goal "${r[col("goal")] ?? ""}"`);
    const date = parseLooseDate(r[col("date")]);
    if (!date) problems.push(`Unrecognized date "${r[col("date")] ?? ""}"`);
    let entry: Omit<Entry, "id"> | null = null;
    if (g && date) {
      const raw = (r[col("result")] ?? "").trim();
      const src = (SOURCES.find((s) => s.toLowerCase() === (r[col("source")] ?? "").trim().toLowerCase()) ?? (r[col("source")] ? SOURCES.find((s) => s.toLowerCase().startsWith((r[col("source")] ?? "").toLowerCase().slice(0, 4))) : undefined) ?? "Other") as Source;
      const base = { goalId: g.id, date, source: src, notes: r[col("notes")] ?? "" };
      if (g.method === "observation") entry = { ...base, value: null, text: raw || "(imported)" };
      else if (g.method === "percentage") {
        const m = raw.match(/^(\d+)\s*\/\s*(\d+)$/);
        const pct = parseFloat(raw);
        if (m && +m[2] > 0) entry = { ...base, value: (+m[1] / +m[2]) * 100, correct: +m[1], total: +m[2] };
        else if (!isNaN(pct)) entry = { ...base, value: pct, correct: Math.round(pct), total: 100 };
      } else if (!isNaN(parseFloat(raw))) entry = { ...base, value: parseFloat(raw) };
      if (!entry) problems.push(`Result "${raw}" isn't a number`);
    }
    return { problems, entry, studentId: st?.id };
  }), [rows, map, students, goals]);

  const ready = checked.filter((c, i) => !c.problems.length && !skip.has(i));
  const bad = checked.map((c, i) => ({ ...c, i })).filter((c) => c.problems.length);

  function confirmImport() {
    addEntries(ready.map((c) => c.entry!));
    setDone({ n: ready.length, ids: [...new Set(ready.map((c) => c.studentId!))] });
    toast.success(`${ready.length} entries imported`);
  }

  if (done) return (
    <div className="mx-auto max-w-xl rounded-2xl border bg-card p-8 text-center">
      <h1 className="text-2xl font-bold">Import complete</h1>
      <p className="mt-2 text-muted-foreground">{done.n} entries were added.</p>
      <ul className="mt-4 space-y-1">{done.ids.map((id) => <li key={id}><Link to="/student/$studentId" params={{ studentId: id }} className="text-primary underline">{students.find((s) => s.id === id)?.name}</Link></li>)}</ul>
      <Button className="mt-6" variant="outline" onClick={() => { setDone(null); setRows([]); setHeaders([]); }}>Import another file</Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Import data</h1>
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-semibold">1. Choose a file</h2>
        <p className="mt-1 text-muted-foreground">CSV or Excel (.xlsx). One row per result, with columns like student, goal, date, result.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2.5 font-medium text-primary-foreground focus-within:ring-2 focus-within:ring-ring">
            <Upload className="size-4" aria-hidden="true" /> Upload file
            <input type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
          <Button variant="outline" onClick={() => setSheets(true)}><FileSpreadsheet className="size-4" aria-hidden="true" /> Connect Google Sheets</Button>
          {fileName && <span className="text-sm text-muted-foreground">Loaded: {fileName}</span>}
        </div>
      </section>

      {headers.length > 0 && (
        <>
          <section className="rounded-2xl border bg-card p-6">
            <h2 className="text-xl font-semibold">2–3. Preview and match columns</h2>
            <p className="mt-1 text-muted-foreground">First 10 rows. We guessed matches from the column names — change any that are wrong.</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>{headers.map((h, i) => (
                    <th key={i} scope="col" className="min-w-40 border-b p-2 align-bottom">
                      <span className="block font-semibold">{h || `Column ${i + 1}`}</span>
                      <label className="sr-only" htmlFor={`map-${i}`}>Match column {h} to</label>
                      <NativeSelect id={`map-${i}`} className="mt-1 h-9 text-sm" value={map[i]} onChange={(e) => setMap(map.map((m, j) => (j === i ? (e.target.value as F) : m)))}>
                        {FIELDS.map((f) => <option key={f} value={f}>{FIELD_LABELS[f]}</option>)}
                      </NativeSelect>
                    </th>
                  ))}</tr>
                </thead>
                <tbody>{rows.slice(0, 10).map((r, i) => <tr key={i} className="border-b">{headers.map((_, j) => <td key={j} className="p-2">{r[j]}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </section>
          <section className="rounded-2xl border bg-card p-6">
            <h2 className="text-xl font-semibold">4. Check</h2>
            <p className="mt-1"><strong>{ready.length}</strong> rows ready · <strong>{bad.length}</strong> rows with problems</p>
            {bad.length > 0 && (
              <ul className="mt-4 space-y-3">
                {bad.map((b) => (
                  <li key={b.i} className="rounded-lg border border-warning/40 bg-warning-soft p-3">
                    <p className="font-medium text-warning">Row {b.i + 2}: {b.problems.join("; ")}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {headers.map((h, j) => map[j] !== "ignore" && (
                        <label key={j} className="text-sm">{h}
                          <Input className="mt-1 h-9 w-40 bg-card" value={rows[b.i][j] ?? ""} onChange={(e) => setRows(rows.map((r, k) => (k === b.i ? r.map((c, x) => (x === j ? e.target.value : c)) : r)))} />
                        </label>
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">Fix the values above, or leave it — rows with problems are skipped.</p>
                  </li>
                ))}
              </ul>
            )}
            <Button size="lg" className="mt-5" disabled={!ready.length} onClick={confirmImport}>5. Import {ready.length} rows</Button>
            {skip.size > 0 && <Button variant="ghost" onClick={() => setSkip(new Set())}>Undo skips</Button>}
          </section>
        </>
      )}

      <Dialog open={sheets} onOpenChange={setSheets}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect Google Sheets</DialogTitle>
            <DialogDescription>Pick a sheet to load into the preview.</DialogDescription>
          </DialogHeader>
          <p className="rounded-md border border-warning/40 bg-warning-soft p-3 font-medium text-warning" role="status">
            Demo only — Google Sheets connection is simulated in this prototype.
          </p>
          <ul className="space-y-2">
            {["Fall data — Room 12", "Reading fluency checks", "Behavior ratings Oct"].map((n, i) => (
              <li key={n}><Button variant="outline" className="w-full justify-start" onClick={() => fakeSheet(i)}><FileSpreadsheet className="size-4" aria-hidden="true" /> {n}</Button></li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

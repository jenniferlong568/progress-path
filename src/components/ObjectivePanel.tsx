import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, ClipboardPlus, Download, Pencil, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { fmtDate } from "@/lib/dates";
import { explainObjective, formatEntryValue, sortByDate, withUnit, type Check } from "@/lib/stats";
import { METHOD_LABELS, type Entry, type Objective } from "@/lib/types";
import { downloadFile, safeName, toCSV } from "@/lib/csv";
import { resultLabel } from "@/lib/measure";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { GoalChart } from "./GoalChart";
import { EntryTable } from "./EntryList";
import { StatusBadge } from "./StatusBadge";

/**
 * One objective. Collapsed, it shows its name, status and latest data point;
 * open, it shows the details, graph, evidence table and actions.
 */
export function ObjectivePanel({ n, objective: o, entries, check, readOnly, studentInitials, onEdit, defaultOpen = false }: {
  n: number; objective: Objective; entries: Entry[]; check: Check; readOnly: boolean; studentInitials: string;
  onEdit: () => void; defaultOpen?: boolean;
}) {
  const openData = useStore((s) => s.openData);
  const deleteObjective = useStore((s) => s.deleteObjective);
  const [open, setOpen] = useState(defaultOpen);
  const [deleting, setDeleting] = useState(false);
  const tableId = `table-${o.id}`;
  const latest = sortByDate(entries).at(-1);

  function exportCSV() {
    const head = ["Date", resultLabel(o), "Correct responses", "Total trials", "Evidence source", "Description", "Where stored", "Notes"];
    const rows = sortByDate(entries).map((e) => [
      e.date, Math.round(e.value * 10) / 10, e.correct, e.total, e.source, e.description, e.storedAt, e.notes,
    ]);
    downloadFile(`${safeName(studentInitials)}_objective_${n}.csv`, toCSV([head, ...rows]));
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <section aria-labelledby={`obj-h-${o.id}`} className="print-avoid rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:p-4">
          <CollapsibleTrigger className="flex min-w-0 flex-1 items-start gap-2 rounded-md text-left">
            <ChevronDown className={cn("mt-1 size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-muted-foreground">Objective {n}</span>
              <span id={`obj-h-${o.id}`} className="block font-semibold">{o.description}</span>
              <span className="sr-only">{open ? "(expanded)" : "(collapsed)"}</span>
            </span>
          </CollapsibleTrigger>
          <div className="flex flex-wrap items-center gap-3 pl-7 sm:pl-0">
            <span className="text-sm">
              <span className="text-muted-foreground">Latest: </span>
              {latest ? <><span className="font-medium">{formatEntryValue(o, latest)}</span> <span className="text-muted-foreground">· {fmtDate(latest.date)}</span></> : <span className="text-muted-foreground">no data yet</span>}
            </span>
            <StatusBadge status={check.status} explain={explainObjective(o, check)} />
          </div>
        </div>

        <CollapsibleContent className="border-t p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <div><dt className="inline text-muted-foreground">Measured by: </dt><dd className="inline">{METHOD_LABELS[o.method]} ({o.unit})</dd></div>
              <div><dt className="inline text-muted-foreground">Baseline: </dt><dd className="inline">{withUnit(o, o.baseline)} ({fmtDate(o.baselineDate)})</dd></div>
              <div><dt className="inline text-muted-foreground">Target: </dt><dd className="inline">{withUnit(o, o.target)} by {fmtDate(o.targetDate)}</dd></div>
            </dl>
            <div className="no-print flex flex-wrap gap-2">
              {!readOnly && (
                <Button onClick={() => openData({ objectiveId: o.id })} data-tour={`add-evidence-${o.id}`}>
                  <ClipboardPlus className="size-4" aria-hidden="true" /> Add evidence
                </Button>
              )}
              <Button variant="outline" asChild data-tour={`tracker-${o.id}`}>
                <Link to="/tracker/$objectiveId" params={{ objectiveId: o.id }}><Printer className="size-4" aria-hidden="true" /> Print tracker</Link>
              </Button>
              <Button variant="outline" onClick={exportCSV}><Download className="size-4" aria-hidden="true" /> Export CSV</Button>
              {!readOnly && (
                <>
                  <Button variant="ghost" size="icon" aria-label={`Edit objective ${n}`} onClick={onEdit}><Pencil className="size-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete objective ${n}`} onClick={() => setDeleting(true)}><Trash2 className="size-4" /></Button>
                </>
              )}
            </div>
          </div>
          <div className="mt-4">
            <GoalChart goal={o} entries={entries} tableId={tableId} height={260} />
          </div>
          <div className="mt-4">
            <h3 className="sr-only">Evidence table</h3>
            <EntryTable objective={o} entries={entries} readOnly={readOnly} id={tableId} />
          </div>
        </CollapsibleContent>

        <AlertDialog open={deleting} onOpenChange={setDeleting}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete objective {n}?</AlertDialogTitle>
              <AlertDialogDescription>The objective and its {entries.length} evidence entries will be removed. This can't be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { deleteObjective(o.id); toast.success("Objective deleted"); }}>
                Delete objective
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </Collapsible>
  );
}

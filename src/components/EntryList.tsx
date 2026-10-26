import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useStore } from "@/lib/store";
import { fmtDate } from "@/lib/dates";
import { formatEntryValue, isLink, sortByDate } from "@/lib/stats";
import type { Entry, Objective } from "@/lib/types";
import { SOURCE_SHAPES, Marker } from "./GoalChart";

export function SourceTag({ source }: { source: Entry["source"] }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border bg-secondary px-2.5 py-0.5 text-sm">
      <svg width="14" height="14" aria-hidden="true"><Marker shape={SOURCE_SHAPES[source]} x={7} y={7} size={4} /></svg>
      {source}
    </span>
  );
}

export function StoredAt({ value }: { value: string }) {
  if (!value) return <>—</>;
  return isLink(value) ? (
    <a href={value} target="_blank" rel="noreferrer" className="break-all font-medium text-primary underline underline-offset-4">
      Open link
    </a>
  ) : (
    <>{value}</>
  );
}

export function resultHeading(o: Objective) {
  switch (o.method) {
    case "percentage": return `Result (${o.unit || "% correct"})`;
    case "frequency": return `Times observed (${o.unit})`;
    case "duration": return `Minutes (${o.unit})`;
    case "rating": return "Rating (1–4)";
    case "observation": return "Observation";
    default: return `Number of ${o.unit}`;
  }
}

export function EntryTable({ objective, entries, readOnly, id }: { objective: Objective; entries: Entry[]; readOnly?: boolean; id?: string }) {
  const openData = useStore((s) => s.openData);
  const del = useStore((s) => s.deleteEntry);
  const [pending, setPending] = useState<Entry | null>(null);
  const rows = sortByDate(entries).reverse();
  return (
    <div className="overflow-x-auto rounded-xl border bg-card print-plain" data-tour={`table-${objective.id}`}>
      <table id={id} className="w-full text-left text-sm" tabIndex={-1}>
        <caption className="sr-only">Evidence for objective: {objective.description}, newest first</caption>
        <thead className="border-b bg-muted/50">
          <tr>
            <th scope="col" className="p-3">Date</th>
            <th scope="col" className="p-3">{resultHeading(objective)}</th>
            <th scope="col" className="p-3">Evidence source</th>
            <th scope="col" className="p-3">Description of evidence</th>
            <th scope="col" className="p-3">Where it's stored</th>
            <th scope="col" className="p-3">Notes</th>
            {!readOnly && <th scope="col" className="p-3 no-print">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No evidence yet.</td></tr>}
          {rows.map((e) => (
            <tr key={e.id} className="border-b align-top last:border-0">
              <td className="whitespace-nowrap p-3">{fmtDate(e.date)}</td>
              <td className="p-3 font-medium">{formatEntryValue(objective, e)}</td>
              <td className="p-3"><SourceTag source={e.source} /></td>
              <td className="p-3">{e.description || "—"}</td>
              <td className="p-3"><StoredAt value={e.storedAt} /></td>
              <td className="p-3 text-muted-foreground">
                {readOnly && e.private ? <em>Private note hidden</em> : e.notes || "—"}
                {!readOnly && e.private && e.notes && <span className="ml-2 text-xs font-medium">(private)</span>}
              </td>
              {!readOnly && (
                <td className="whitespace-nowrap p-3 no-print">
                  <Button variant="ghost" size="icon" aria-label={`Edit entry from ${fmtDate(e.date)}`} onClick={() => openData({ entryId: e.id })}><Pencil className="size-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete entry from ${fmtDate(e.date)}`} onClick={() => setPending(e)}><Trash2 className="size-4" /></Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
            <AlertDialogDescription>The {pending && fmtDate(pending.date)} entry will be removed from the table and graph. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (pending) { del(pending.id); toast.success("Entry deleted"); } setPending(null); }}>
              Delete entry
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

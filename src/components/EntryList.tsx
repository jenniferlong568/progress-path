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
import { formatValue, sortByDate } from "@/lib/stats";
import { RATING_LABELS, type Entry, type Goal } from "@/lib/types";
import { SOURCE_SHAPES, Marker } from "./GoalChart";

export function SourceTag({ source }: { source: Entry["source"] }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border bg-secondary px-2.5 py-0.5 text-sm">
      <svg width="14" height="14" aria-hidden="true"><Marker shape={SOURCE_SHAPES[source]} x={7} y={7} size={4} /></svg>
      {source}
    </span>
  );
}

function useDelete() {
  const del = useStore((s) => s.deleteEntry);
  const [pending, setPending] = useState<Entry | null>(null);
  const dialog = (
    <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
          <AlertDialogDescription>
            The {pending && fmtDate(pending.date)} entry will be removed from the table and graph. This can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => { if (pending) { del(pending.id); toast.success("Entry deleted"); } setPending(null); }}
          >
            Delete entry
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { ask: setPending, dialog };
}

export function EntryTable({ goal, entries, readOnly, id }: { goal: Goal; entries: Entry[]; readOnly?: boolean; id?: string }) {
  const openData = useStore((s) => s.openData);
  const { ask, dialog } = useDelete();
  const rows = sortByDate(entries).reverse();
  const resultHead = goal.method === "percentage" ? "Result (% correct)" : goal.method === "rating" ? "Rating (1–4)" : goal.method === "observation" ? "Observation" : "Result (count)";
  return (
    <div className="overflow-x-auto rounded-xl border bg-card print-plain">
      <table id={id} className="w-full text-left" tabIndex={-1}>
        <caption className="sr-only">Progress data for {goal.area} goal, newest first</caption>
        <thead className="border-b bg-muted/50 text-sm">
          <tr>
            <th scope="col" className="p-3">Date</th>
            {goal.method === "percentage" && <><th scope="col" className="p-3">Correct</th><th scope="col" className="p-3">Total</th></>}
            <th scope="col" className="p-3">{resultHead}</th>
            <th scope="col" className="p-3">Evidence source</th>
            <th scope="col" className="p-3">Notes</th>
            {!readOnly && <th scope="col" className="p-3 no-print"><span className="sr-only">Actions</span>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No entries yet.</td></tr>
          )}
          {rows.map((e) => (
            <tr key={e.id} className="border-b align-top last:border-0">
              <td className="whitespace-nowrap p-3">{fmtDate(e.date)}</td>
              {goal.method === "percentage" && <><td className="p-3">{e.correct ?? "—"}</td><td className="p-3">{e.total ?? "—"}</td></>}
              <td className="p-3 font-medium">
                {goal.method === "percentage" ? (e.value != null ? `${Math.round(e.value)}%` : "—")
                  : goal.method === "rating" ? <>{e.value} <span className="font-normal text-muted-foreground">– {RATING_LABELS[e.value ?? 0]}</span></>
                  : formatValue(goal, e)}
              </td>
              <td className="p-3"><SourceTag source={e.source} /></td>
              <td className="p-3 text-muted-foreground">
                {readOnly && e.private ? <em>Private note hidden</em> : e.notes || "—"}
                {!readOnly && e.private && e.notes && <span className="ml-2 text-xs font-medium">(private)</span>}
              </td>
              {!readOnly && (
                <td className="whitespace-nowrap p-3 no-print">
                  <Button variant="ghost" size="icon" aria-label={`Edit entry from ${fmtDate(e.date)}`} onClick={() => openData({ entryId: e.id })}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete entry from ${fmtDate(e.date)}`} onClick={() => ask(e)}>
                    <Trash2 className="size-4" />
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {dialog}
    </div>
  );
}

export function ObservationTimeline({ goal, entries, readOnly }: { goal: Goal; entries: Entry[]; readOnly?: boolean }) {
  const openData = useStore((s) => s.openData);
  const { ask, dialog } = useDelete();
  const rows = sortByDate(entries).reverse();
  if (!rows.length) return <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">No observations yet.</p>;
  return (
    <ol className="relative space-y-4 border-l-2 border-border pl-6" aria-label={`Observation timeline for ${goal.area} goal`}>
      {rows.map((e) => (
        <li key={e.id} className="relative rounded-xl border bg-card p-4">
          <span className="absolute -left-[33px] top-5 size-3.5 rounded-full border-2 border-primary bg-card" aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{fmtDate(e.date)}</p>
            <div className="flex items-center gap-1">
              <SourceTag source={e.source} />
              {!readOnly && (
                <>
                  <Button variant="ghost" size="icon" aria-label={`Edit observation from ${fmtDate(e.date)}`} onClick={() => openData({ entryId: e.id })}><Pencil className="size-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete observation from ${fmtDate(e.date)}`} onClick={() => ask(e)}><Trash2 className="size-4" /></Button>
                </>
              )}
            </div>
          </div>
          <p className="mt-2">{e.text}</p>
          {e.notes && (!readOnly || !e.private) && <p className="mt-1 text-sm text-muted-foreground">Note: {e.notes}{e.private && !readOnly ? " (private)" : ""}</p>}
        </li>
      ))}
      {dialog}
    </ol>
  );
}

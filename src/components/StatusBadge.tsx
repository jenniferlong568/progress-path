import { AlertTriangle, CheckCircle2, CircleHelp, Info, OctagonAlert, Trophy } from "lucide-react";
import { STATUS_LABELS, STATUS_RULES, type Status } from "@/lib/stats";
import { STATUS_CONFIG } from "@/lib/status-config";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const STYLES: Record<Status, string> = {
  on_track: "bg-success-soft text-success border-success/30",
  met: "bg-primary text-primary-foreground border-primary",
  slightly_below: "bg-warning-soft text-warning border-warning/30",
  critically_below: "bg-destructive/10 text-destructive border-destructive/40",
  needs_data: "bg-info-soft text-info border-info/30",
};
export const STATUS_ICONS = {
  on_track: CheckCircle2, met: Trophy, slightly_below: AlertTriangle, critically_below: OctagonAlert, needs_data: CircleHelp,
};

/** A status in words with an icon. With `explain`, adds a "How is this calculated?" button. */
export function StatusBadge({ status, explain, className, label, explainTitle = "How is this calculated?" }: {
  status: Status; explain?: string[]; className?: string;
  /** Text to show instead of the English label (e.g. on the Spanish report) */
  label?: string; explainTitle?: string;
}) {
  const text = label ?? STATUS_LABELS[status];
  const Icon = STATUS_ICONS[status];
  const badge = (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-sm font-medium", STYLES[status], className)}>
      <Icon className="size-4" aria-hidden="true" />
      {text}
    </span>
  );
  if (!explain) return badge;
  return (
    <span className="inline-flex items-center gap-1">
      {badge}
      <Popover>
        <PopoverTrigger
          className="relative z-10 inline-flex size-7 items-center justify-center rounded-full border bg-card text-muted-foreground hover:text-foreground"
          aria-label={`${explainTitle} (${text})`}
          onClick={(e) => e.stopPropagation()}
        >
          <Info className="size-4" aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent className="w-80 text-sm" onClick={(e) => e.stopPropagation()}>
          <p className="mb-2 font-semibold">{explainTitle}</p>
          <ul className="space-y-1.5">
            {explain.map((l, i) => <li key={i} className={i === 0 ? "font-medium" : "text-muted-foreground"}>{l}</li>)}
          </ul>
        </PopoverContent>
      </Popover>
    </span>
  );
}

/** The general rules, for legends. */
export function StatusInfo() {
  return (
    <Popover>
      <PopoverTrigger className="inline-flex size-7 items-center justify-center rounded-full border bg-card text-muted-foreground hover:text-foreground" aria-label="How status is decided">
        <Info className="size-4" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent className="w-80 text-sm">
        <p className="mb-2 font-semibold">How status is decided</p>
        <ul className="list-disc space-y-1 pl-4">
          {STATUS_RULES.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

const ORDER: Status[] = [...STATUS_CONFIG.rollupOrder].reverse();

/** Counts by status, in words and colour. Recalculates whenever evidence changes. */
export function AtAGlance({ statuses, noun, periodName }: { statuses: Status[]; noun: string; periodName: string }) {
  return (
    <section aria-labelledby="glance-h" className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="glance-h" className="text-lg font-semibold">At a glance</h2>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          {statuses.length} {noun}{statuses.length === 1 ? "" : "s"} · {periodName} <StatusInfo />
        </p>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-live="polite">
        {ORDER.map((s) => {
          const Icon = STATUS_ICONS[s];
          const n = statuses.filter((x) => x === s).length;
          return (
            <li key={s} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2", STYLES[s])}>
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className="text-2xl font-bold leading-none">{n}</span>
              <span className="text-sm font-medium leading-tight">{STATUS_LABELS[s]}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import { AlertTriangle, CheckCircle2, CircleHelp, Info, NotebookPen, Trophy } from "lucide-react";
import { STATUS_LABELS, STATUS_RULES, type Status } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const STYLES: Record<Status, string> = {
  on_track: "bg-success-soft text-success border-success/30",
  met: "bg-primary text-primary-foreground border-primary",
  below: "bg-warning-soft text-warning border-warning/30",
  needs_data: "bg-info-soft text-info border-info/30",
  notes: "bg-muted text-muted-foreground border-border",
};
export const STATUS_ICONS = { on_track: CheckCircle2, met: Trophy, below: AlertTriangle, needs_data: CircleHelp, notes: NotebookPen };

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const Icon = STATUS_ICONS[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-sm font-medium", STYLES[status], className)}>
      <Icon className="size-4" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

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

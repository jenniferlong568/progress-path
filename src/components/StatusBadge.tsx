import { AlertTriangle, CheckCircle2, CircleHelp, NotebookPen } from "lucide-react";
import { STATUS_LABELS, type GoalStatus } from "@/lib/stats";
import { cn } from "@/lib/utils";

const STYLES: Record<GoalStatus, string> = {
  on_track: "bg-success-soft text-success border-success/30",
  below: "bg-warning-soft text-warning border-warning/30",
  needs_data: "bg-info-soft text-info border-info/30",
  notes: "bg-muted text-muted-foreground border-border",
};
const ICONS = { on_track: CheckCircle2, below: AlertTriangle, needs_data: CircleHelp, notes: NotebookPen };

export function StatusBadge({ status, className }: { status: GoalStatus; className?: string }) {
  const Icon = ICONS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-medium whitespace-nowrap",
        STYLES[status],
        className,
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

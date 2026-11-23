import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Entry, Objective, Source } from "@/lib/types";
import { SOURCES, isPercent } from "@/lib/types";
import { resultLabel } from "@/lib/measure";
import { fmtShort } from "@/lib/dates";
import { fmtNum as formatNumber, sortByDate } from "@/lib/stats";

type Shape = "circle" | "square" | "triangle" | "diamond" | "cross" | "star";
export const SOURCE_SHAPES: Record<Source, Shape> = {
  "Teacher observation": "circle",
  "Work sample": "square",
  "Classroom assessment": "triangle",
  "Curriculum-based measure": "diamond",
  "Related service provider": "cross",
  Other: "star",
};

export function Marker({ shape, x = 8, y = 8, size = 6 }: { shape: Shape; x?: number; y?: number; size?: number }) {
  const s = size;
  const common = { stroke: "var(--color-primary)", strokeWidth: 2, fill: "var(--color-card)" };
  switch (shape) {
    case "circle":
      return <circle cx={x} cy={y} r={s} {...common} fill="var(--color-primary)" />;
    case "square":
      return <rect x={x - s} y={y - s} width={s * 2} height={s * 2} {...common} />;
    case "triangle":
      return <polygon points={`${x},${y - s - 1} ${x + s + 1},${y + s} ${x - s - 1},${y + s}`} {...common} fill="var(--color-primary)" />;
    case "diamond":
      return <polygon points={`${x},${y - s - 1} ${x + s + 1},${y} ${x},${y + s + 1} ${x - s - 1},${y}`} {...common} />;
    case "cross":
      return (
        <g stroke="var(--color-foreground)" strokeWidth={3}>
          <line x1={x - s} y1={y - s} x2={x + s} y2={y + s} />
          <line x1={x - s} y1={y + s} x2={x + s} y2={y - s} />
        </g>
      );
    default:
      return <polygon points={star(x, y, s + 1)} {...common} fill="var(--color-foreground)" stroke="var(--color-foreground)" strokeWidth={1} />;
  }
}
function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r / 2.2;
    pts.push(`${cx + rr * Math.cos(rad)},${cy + rr * Math.sin(rad)}`);
  }
  return pts.join(" ");
}

export function SourceLegend({ sources }: { sources: Source[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground" aria-label="Chart legend">
      {sources.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <svg width="16" height="16" aria-hidden="true">
            <Marker shape={SOURCE_SHAPES[s]} size={5} />
          </svg>
          {s}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <svg width="26" height="10" aria-hidden="true">
          <line x1="0" y1="5" x2="26" y2="5" stroke="var(--color-muted-foreground)" strokeWidth="2" strokeDasharray="5 4" />
        </svg>
        Baseline
      </li>
      <li className="flex items-center gap-1.5">
        <svg width="26" height="10" aria-hidden="true">
          <line x1="0" y1="5" x2="26" y2="5" stroke="var(--color-success)" strokeWidth="2" strokeDasharray="2 3" />
        </svg>
        Target
      </li>
    </ul>
  );
}

export function GoalChart({
  goal,
  entries,
  height = 300,
  compact = false,
  tableId,
}: {
  goal: Objective;
  entries: Entry[];
  height?: number;
  compact?: boolean;
  tableId?: string;
}) {
  const data = sortByDate(entries)
    .map((e) => ({ date: e.date, label: fmtShort(e.date), value: e.value, source: e.source }));
  const usedSources = SOURCES.filter((s) => data.some((d) => d.source === s));
  // Keep the baseline and target lines in view, not just the results.
  const values = [...data.map((d) => d.value), goal.baseline, goal.target];
  const lo = Math.min(...values), hi = Math.max(...values), pad = Math.max(1, (hi - lo) * 0.08);
  const domain: [number, number] =
    isPercent(goal.method) ? [0, 100] : goal.method === "rubric" ? [0, 4] : [Math.max(0, Math.floor(lo - pad)), Math.ceil(hi + pad)];
  const last = data[data.length - 1];
  const label = `Line graph of ${data.length} results for objective: ${goal.description} Baseline ${formatNumber(goal, goal.baseline)}, target ${formatNumber(goal, goal.target)}${last ? `, most recent result ${formatNumber(goal, last.value)} on ${fmtShort(last.date)}` : ""}.${tableId ? " The same data is listed in the table below." : ""}`;

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-dashed bg-muted/40 p-8 text-muted-foreground" style={{ height }}>
        No results yet. Add evidence to see the graph.
      </div>
    );
  }

  return (
    <figure className="space-y-3">
      <div role="img" aria-label={label} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 16, right: compact ? 16 : 90, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "var(--color-muted-foreground)", fontSize: 13 }} tickLine={false} axisLine={{ stroke: "var(--color-border)" }} />
            <YAxis
              domain={domain}
              ticks={goal.method === "rubric" ? [1, 2, 3, 4] : undefined}
              tick={{ fill: "var(--color-muted-foreground)", fontSize: 13 }}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={(v) => (isPercent(goal.method) ? `${v}%` : String(v))}
              label={isPercent(goal.method) || goal.method === "rubric" ? undefined : { value: resultLabel(goal), angle: -90, position: "insideLeft", fill: "var(--color-muted-foreground)", fontSize: 12, dy: 60 }}
            />
            {!compact && (
              <Tooltip
                formatter={(v: number, _n, p) => [formatNumber(goal, v), p?.payload?.source]}
                contentStyle={{ borderRadius: 10, border: "1px solid var(--color-border)", fontSize: 14 }}
              />
            )}
            {goal.baseline != null && (
              <ReferenceLine
                y={goal.baseline}
                stroke="var(--color-muted-foreground)"
                strokeWidth={2}
                strokeDasharray="6 4"
                label={{ value: `Baseline ${formatNumber(goal, goal.baseline)}`, position: "right", fill: "var(--color-muted-foreground)", fontSize: 13 }}
              />
            )}
            {goal.target != null && (
              <ReferenceLine
                y={goal.target}
                stroke="var(--color-success)"
                strokeWidth={2}
                strokeDasharray="2 3"
                label={{ value: `Target ${formatNumber(goal, goal.target)}`, position: "right", fill: "var(--color-success)", fontSize: 13 }}
              />
            )}
            <Line
              type="linear"
              dataKey="value"
              stroke="var(--color-primary)"
              strokeWidth={2.5}
              isAnimationActive={false}
              dot={(p: { cx?: number; cy?: number; payload?: { source: Source }; index?: number }) => (
                <g key={p.index}>
                  <Marker shape={SOURCE_SHAPES[p.payload!.source]} x={p.cx} y={p.cy} size={compact ? 4 : 6} />
                </g>
              )}
              activeDot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {!compact && (
        <figcaption className="flex flex-wrap items-center justify-between gap-3">
          <SourceLegend sources={usedSources} />
          {tableId && (
            <a href={`#${tableId}`} className="text-sm font-medium text-primary underline underline-offset-4 no-print">
              View data as table
            </a>
          )}
        </figcaption>
      )}
    </figure>
  );
}

export function Sparkline({ goal, entries }: { goal: Objective; entries: Entry[] }) {
  const vals = sortByDate(entries).slice(-10);
  if (vals.length < 2) return <span className="text-sm text-muted-foreground">Not enough data</span>;
  const w = 120, h = 32;
  const nums = vals.map((v) => v.value);
  const min = Math.min(...nums, goal.baseline, goal.target);
  const max = Math.max(...nums, goal.baseline, goal.target);
  const y = (v: number) => h - 3 - ((v - min) / (max - min || 1)) * (h - 6);
  const pts = nums.map((v, i) => `${(i / (nums.length - 1)) * (w - 6) + 3},${y(v)}`).join(" ");
  return (
    <svg width={w} height={h} role="img" aria-label={`Recent results: ${nums.map((n) => formatNumber(goal, n)).join(", ")}`}>
      {goal.target != null && <line x1="0" x2={w} y1={y(goal.target)} y2={y(goal.target)} stroke="var(--color-success)" strokeDasharray="2 3" />}
      <polyline points={pts} fill="none" stroke="var(--color-primary)" strokeWidth="2" />
    </svg>
  );
}

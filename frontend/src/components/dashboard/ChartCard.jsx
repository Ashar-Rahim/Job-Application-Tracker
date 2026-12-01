import { clsx } from "clsx";
import { useState } from "react";

import { Card } from "@/components/ui/Card";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

/**
 * Card shell for a chart with a Chart/Table switch — every value in the chart is
 * also reachable as a table (tooltips enhance, never gate).
 */
export function ChartCard({ title, description, chart, table, dimmed, className }) {
  const [view, setView] = useState("chart");
  return (
    <Card className={clsx("flex flex-col", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[0.9375rem] font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-subtle">{description}</p>}
        </div>
        <SegmentedControl
          label={`${title} view`}
          size="sm"
          options={[
            { value: "chart", label: "Chart" },
            { value: "table", label: "Table" },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      <div className={clsx("mt-5 flex-1 transition-opacity", dimmed && "opacity-50")}>{view === "chart" ? chart : table}</div>
    </Card>
  );
}

/** Tooltip body: value leads (strong), label follows; a short line key carries identity. */
export function TooltipBox({ title, rows }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm shadow-overlay">
      <div className="mb-1 text-xs text-ink-subtle">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: r.color }} />
          <span className="num font-semibold text-ink">{r.value}</span>
          <span className="text-ink-subtle">{r.label}</span>
        </div>
      ))}
    </div>
  );
}

export function DataTable({ columns, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={clsx("eyebrow py-2 pr-4", c.align === "right" && "pr-0 text-right")}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c.key} className={clsx("py-2 pr-4", c.align === "right" && "num pr-0 text-right")}>
                  {r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

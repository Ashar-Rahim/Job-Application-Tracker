import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { formatNumber, formatPercent } from "@/lib/format";

import { ChartCard, DataTable, TooltipBox } from "./ChartCard";
import { CHART } from "./chartTheme";

/**
 * Status breakdown in pipeline order. Job = compare magnitudes of ordered stages,
 * so: horizontal bars, ONE hue (status colours are reserved for state badges),
 * <=24px thick, 4px rounded data-end, value at the tip; per-bar hover tooltip.
 */
export function StatusFunnelChart({ breakdown, dimmed }) {
  const total = breakdown.reduce((n, r) => n + r.count, 0);
  const data = breakdown.map((r) => ({ ...r, share: total ? r.count / total : 0 }));

  const chart = (
    <div role="img" aria-label={`Applications by status: ${data.map((d) => `${d.label} ${d.count}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height={data.length * 44 + 8}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, bottom: 0, left: 0 }} barCategoryGap={12}>
          <XAxis type="number" hide domain={[0, (max) => Math.max(1, max)]} />
          <YAxis
            type="category"
            dataKey="label"
            width={84}
            tickLine={false}
            axisLine={false}
            tick={{ ...CHART.font, fill: CHART.label }}
          />
          <Tooltip
            cursor={{ fill: CHART.hoverBand }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={payload[0].payload.label}
                  rows={[
                    {
                      label: `${formatPercent(payload[0].payload.share)} of all`,
                      value: formatNumber(payload[0].payload.count),
                      color: CHART.series,
                    },
                  ]}
                />
              ) : null
            }
          />
          <Bar
            dataKey="count"
            name="Applications"
            fill={CHART.series}
            barSize={20}
            radius={[0, 4, 4, 0]}
            activeBar={{ fill: CHART.seriesHover }}
            minPointSize={(v) => (v > 0 ? 3 : 0)}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="count"
              position="right"
              offset={8}
              formatter={formatNumber}
              style={{ ...CHART.font, fill: CHART.label, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  const table = (
    <DataTable
      columns={[
        { key: "label", label: "Status" },
        { key: "count", label: "Applications", align: "right" },
        { key: "share", label: "Share", align: "right" },
      ]}
      rows={data.map((d) => ({ label: d.label, count: formatNumber(d.count), share: formatPercent(d.share) }))}
    />
  );

  return (
    <ChartCard
      title="Pipeline by status"
      description={`${formatNumber(total)} application${total === 1 ? "" : "s"} in this period`}
      chart={chart}
      table={table}
      dimmed={dimmed}
    />
  );
}

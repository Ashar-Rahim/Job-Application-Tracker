import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { formatNumber } from "@/lib/format";

import { ChartCard, DataTable, TooltipBox } from "./ChartCard";
import { CHART, niceMax, periodLabel, periodTick } from "./chartTheme";

/**
 * Applications submitted per period. Single series -> area (2px line, ~10% wash),
 * no legend (the title names it), crosshair tooltip snapping to the period,
 * end-dot with a 2px surface ring and the latest value labelled.
 */
export function VelocityChart({ timeline, dimmed, className }) {
  const { interval, points } = timeline;
  const last = points.length - 1;
  const total = points.reduce((n, p) => n + p.applications, 0);
  const unit = interval === "week" ? "week" : "month";

  const EndDot = (props) => {
    const { cx, cy, index, payload } = props;
    if (index !== last || cx == null) return <g key={`d-${index}`} />;
    return (
      <g key="end">
        <circle cx={cx} cy={cy} r={4} fill={CHART.series} stroke={CHART.surface} strokeWidth={2} />
        <text x={cx} y={cy - 12} textAnchor="end" style={{ ...CHART.font, fill: CHART.label, fontWeight: 600 }}>
          {formatNumber(payload.applications)}
        </text>
      </g>
    );
  };

  const chart = (
    <div role="img" aria-label={`Applications per ${unit}: ${points.map((p) => `${periodLabel(p.period, interval)} ${p.applications}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={points} margin={{ top: 20, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis
            dataKey="period"
            tickFormatter={(v, i) => periodTick(v, i, interval)}
            tickLine={false}
            axisLine={{ stroke: CHART.grid }}
            tick={{ ...CHART.font, fill: CHART.axis }}
            minTickGap={16}
            tickMargin={8}
          />
          <YAxis
            allowDecimals={false}
            width={32}
            tickLine={false}
            axisLine={false}
            tick={{ ...CHART.font, fill: CHART.axis }}
            domain={[0, niceMax(Math.max(0, ...points.map((p) => p.applications)))]}
            tickCount={5}
          />
          <Tooltip
            cursor={{ stroke: CHART.cursor, strokeWidth: 1 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={periodLabel(payload[0].payload.period, interval)}
                  rows={[{ label: "applications", value: formatNumber(payload[0].payload.applications), color: CHART.series }]}
                />
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="applications"
            stroke={CHART.series}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill={CHART.series}
            fillOpacity={0.1}
            dot={EndDot}
            activeDot={{ r: 4, fill: CHART.series, stroke: CHART.surface, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );

  const table = (
    <DataTable
      columns={[
        { key: "period", label: interval === "week" ? "Week" : "Month" },
        { key: "applications", label: "Applications", align: "right" },
        { key: "interviews", label: "Interviews", align: "right" },
        { key: "offers", label: "Offers", align: "right" },
      ]}
      rows={[...points].reverse().map((p) => ({
        period: periodLabel(p.period, interval),
        applications: formatNumber(p.applications),
        interviews: formatNumber(p.interviews),
        offers: formatNumber(p.offers),
      }))}
    />
  );

  return (
    <ChartCard
      title="Application velocity"
      description={`${formatNumber(total)} submitted · per ${unit}`}
      chart={chart}
      table={table}
      dimmed={dimmed}
      className={className}
    />
  );
}

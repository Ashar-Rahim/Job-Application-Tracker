import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import { todayISO } from "@/lib/format";

/**
 * Dashboard scope, kept in the URL (?range=90d&interval=week).
 * Every tile and chart reads the same slice, so the numbers always agree.
 */
export const RANGES = [
  { value: "30d", label: "Last 30 days", days: 30, interval: "week" },
  { value: "90d", label: "Last 90 days", days: 90, interval: "week" },
  { value: "12m", label: "Last 12 months", days: 365, interval: "month" },
  { value: "all", label: "All time", days: null, interval: "month" },
];
export const DEFAULT_RANGE = "12m";

function isoDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days + 1);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function useDashboardFilters() {
  const [params, setParams] = useSearchParams();
  const range = RANGES.find((r) => r.value === params.get("range")) ?? RANGES.find((r) => r.value === DEFAULT_RANGE);
  const interval = ["week", "month"].includes(params.get("interval")) ? params.get("interval") : range.interval;

  const apiParams = useMemo(() => {
    const p = { interval };
    // "All time": totals unfiltered; the timeline covers the last 12 buckets (backend default).
    if (range.days) Object.assign(p, { from: isoDaysAgo(range.days), to: todayISO() });
    return p;
  }, [range, interval]);

  const set = useCallback(
    (changes) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        // Picking a range resets the interval to that range's natural granularity.
        if ("range" in changes && !("interval" in changes)) next.delete("interval");
        if (next.get("range") === DEFAULT_RANGE) next.delete("range");
        return next;
      }),
    [setParams],
  );

  return { range, interval, apiParams, setRange: (r) => set({ range: r }), setInterval: (i) => set({ interval: i }) };
}

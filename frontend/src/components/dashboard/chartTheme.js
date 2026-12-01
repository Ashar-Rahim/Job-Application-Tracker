/**
 * Chart tokens (mirror src/styles/index.css). SVG attributes need literal colours.
 * Series colour validated with the dataviz palette validator: #4338ca passes
 * lightness band, chroma floor and >=3:1 contrast on the white surface.
 */
export const CHART = {
  series: "#4338ca", // primary indigo — the single data hue
  seriesHover: "#5b52d6", // slight lighten for the hovered mark
  surface: "#ffffff",
  grid: "#e2e8f0", // hairline, solid, recessive
  axis: "#64748b", // ink-subtle (text token, never the series colour)
  label: "#0f172a", // ink
  cursor: "#94a3b8",
  hoverBand: "#f1f5f9",
  font: { fontSize: 12, fontFamily: "Inter Variable, Inter, ui-sans-serif, system-ui, sans-serif" },
};

const monthFmt = new Intl.DateTimeFormat(undefined, { month: "short" });
const monthYearFmt = new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric" });
const dayFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

const asDate = (iso) => new Date(`${iso}T00:00:00`);

/** Axis tick: "Jun" (with the year on January and the first tick), or "Jun 2" for weeks. */
export function periodTick(iso, index, interval) {
  const d = asDate(iso);
  if (interval === "week") return dayFmt.format(d);
  return index === 0 || d.getMonth() === 0 ? `${monthFmt.format(d)} ’${String(d.getFullYear()).slice(2)}` : monthFmt.format(d);
}

/** Tooltip / table: "June 2026" or "Week of Jun 2". */
export function periodLabel(iso, interval) {
  const d = asDate(iso);
  return interval === "week" ? `Week of ${dayFmt.format(d)}` : monthYearFmt.format(d);
}

/** Round an axis max up to a clean value with ~4 integer ticks: 11 -> 12, 37 -> 40, 0 -> 4. */
export function niceMax(max) {
  if (!max || max <= 4) return 4;
  const rough = max / 4;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 3, 5, 10].map((m) => m * mag).find((s) => s >= rough && Number.isInteger(s)) ?? Math.ceil(rough);
  return Math.ceil(max / step) * step;
}

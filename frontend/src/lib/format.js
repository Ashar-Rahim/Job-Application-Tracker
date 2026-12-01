// Locale-aware formatters. Render their output inside a `.num` element for tabular digits.

const nf = new Intl.NumberFormat(undefined);
const pf = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
const df = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const dtf = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export const EMPTY = "—";

export function formatNumber(n) {
  return n == null || Number.isNaN(n) ? EMPTY : nf.format(n);
}

/** 0.4286 -> "42.9%" */
export function formatPercent(ratio) {
  return ratio == null ? EMPTY : pf.format(ratio);
}

export function formatMoney(amount, currency = "USD", { compact = false } = {}) {
  if (amount == null) return EMPTY;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
      notation: compact ? "compact" : "standard",
    }).format(amount);
  } catch {
    return `${nf.format(amount)} ${currency}`;
  }
}

export function formatSalaryRange(min, max, currency = "USD") {
  if (min == null && max == null) return EMPTY;
  if (min != null && max != null && min !== max) {
    return `${formatMoney(min, currency, { compact: true })} – ${formatMoney(max, currency, { compact: true })}`;
  }
  return formatMoney(min ?? max, currency, { compact: true });
}

/** Accepts "YYYY-MM-DD" (treated as a calendar date, no TZ shift) or an ISO datetime. */
export function formatDate(value) {
  if (!value) return EMPTY;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? EMPTY : df.format(d);
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/** "2 days ago", "in 3 hours", "yesterday" */
export function formatRelative(value, now = Date.now()) {
  if (!value) return EMPTY;
  const diff = new Date(value).getTime() - now;
  const abs = Math.abs(diff);
  const units = [
    ["year", 31_536_000_000],
    ["month", 2_592_000_000],
    ["week", 604_800_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return "just now";
}

/** ISO datetime -> value for <input type="datetime-local"> in the user's timezone. */
export function toDateTimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value (local time) -> ISO string with timezone, or null. */
export function fromDateTimeLocal(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDateTime(value) {
  if (!value) return EMPTY;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? EMPTY : dtf.format(d);
}

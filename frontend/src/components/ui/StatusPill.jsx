import { clsx } from "clsx";

import { APPLICATION_STATUSES, labelFor } from "@/lib/constants";

// Full class strings (not interpolated) so Tailwind can see them at build time.
const TONES = {
  SAVED: "bg-status-saved-bg text-status-saved-fg ring-status-saved-ring",
  APPLIED: "bg-status-applied-bg text-status-applied-fg ring-status-applied-ring",
  INTERVIEW: "bg-status-interview-bg text-status-interview-fg ring-status-interview-ring",
  OFFER: "bg-status-offer-bg text-status-offer-fg ring-status-offer-ring",
  REJECTED: "bg-status-rejected-bg text-status-rejected-fg ring-status-rejected-ring",
};

const DOTS = {
  SAVED: "bg-status-saved-dot",
  APPLIED: "bg-status-applied-dot",
  INTERVIEW: "bg-status-interview-dot",
  OFFER: "bg-status-offer-dot",
  REJECTED: "bg-status-rejected-dot",
};

/** Pipeline status badge. Colour is paired with a text label, never colour alone. */
export function StatusPill({ status, size = "md", className }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap",
        size === "sm" ? "px-2 py-px text-[0.6875rem]" : "px-2.5 py-0.5 text-xs",
        TONES[status] ?? TONES.SAVED,
        className,
      )}
    >
      <span aria-hidden className={clsx("size-1.5 rounded-full", DOTS[status] ?? DOTS.SAVED)} />
      {labelFor(APPLICATION_STATUSES, status)}
    </span>
  );
}

/** Neutral badge for roles, templates, tags. */
export function Badge({ tone = "neutral", className, children }) {
  const tones = {
    neutral: "bg-surface-muted text-ink-muted ring-line",
    primary: "bg-primary-soft text-primary ring-primary-ring",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-md px-1.5 py-px text-[0.6875rem] font-medium ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

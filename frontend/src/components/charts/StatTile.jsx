import { clsx } from "clsx";
import { Link } from "react-router-dom";

/**
 * KPI tile: label, large value, context line.
 * The big value uses proportional figures (tabular digits look loose at display
 * size); the small context line keeps tabular figures.
 */
export function StatTile({ label, value, hint, to, className }) {
  const body = (
    <>
      <div className="eyebrow">{label}</div>
      <div className="mt-2 text-[1.75rem] leading-8 font-semibold tracking-tight text-ink">{value}</div>
      {hint && <div className="num mt-1 truncate text-[0.8125rem] text-ink-subtle">{hint}</div>}
    </>
  );
  const cls = clsx("block rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card", className);
  return to ? (
    <Link to={to} className={clsx(cls, "transition-colors hover:border-line-strong")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

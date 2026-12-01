import { clsx } from "clsx";

/** Small single-choice toggle (radio group semantics). */
export function SegmentedControl({ label, options, value, onChange, size = "md" }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-[var(--radius-control)] border border-line bg-surface-muted p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={clsx(
              "rounded-[calc(var(--radius-control)-2px)] font-medium transition-colors",
              size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
              active ? "bg-surface text-ink shadow-card" : "text-ink-subtle hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

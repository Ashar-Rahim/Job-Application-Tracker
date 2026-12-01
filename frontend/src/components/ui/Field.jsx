import { clsx } from "clsx";
import { useId } from "react";

// Full width unless the caller sets a width (avoids conflicting w-full + w-44 classes).
const width = (className) => (/(^|\s)(\w+:)?w-/.test(className ?? "") ? "" : "w-full");

const control =
  "block rounded-[var(--radius-control)] border bg-surface px-3 text-sm text-ink placeholder:text-ink-faint " +
  "transition-colors duration-150 focus:outline-none focus:ring-3 disabled:bg-surface-muted disabled:text-ink-subtle";
const ok = "border-line hover:border-line-strong focus:border-primary focus:ring-primary-ring/60";
const bad = "border-danger/60 focus:border-danger focus:ring-danger/15";

/**
 * Label + control + hint/error, wired for a11y (aria-describedby, aria-invalid).
 * Render-prop child receives the control props:
 *   <Field label="Email" error={e}>{(p) => <Input type="email" {...p} />}</Field>
 */
export function Field({ label, hint, error, required, className, children }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={clsx("space-y-1.5", className)}>
      {label && (
        <label htmlFor={id} className="block text-[0.8125rem] font-medium text-ink">
          {label}
          {required && <span className="ml-0.5 text-ink-faint" aria-hidden>*</span>}
        </label>
      )}
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, required, invalid: !!error })}
      {error ? (
        <p id={`${id}-error`} className="text-[0.8125rem] text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[0.8125rem] text-ink-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ invalid, className, ...props }) {
  return <input className={clsx(control, width(className), "h-9", invalid ? bad : ok, className)} {...props} />;
}

export function Textarea({ invalid, className, rows = 4, ...props }) {
  return <textarea rows={rows} className={clsx(control, width(className), "py-2 leading-6", invalid ? bad : ok, className)} {...props} />;
}

export function Select({ invalid, className, options = [], placeholder, ...props }) {
  return (
    <select className={clsx(control, width(className), "select-chevron h-9 pr-9", invalid ? bad : ok, className)} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

import { clsx } from "clsx";

export function Card({ as: Component = "section", className, padded = true, children, ...props }) {
  return (
    <Component
      className={clsx(
        "rounded-[var(--radius-card)] border border-line bg-surface shadow-card",
        padded && "p-6",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardHeader({ title, description, actions, className }) {
  return (
    <div className={clsx("flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 className="text-[0.9375rem] font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-ink-subtle">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

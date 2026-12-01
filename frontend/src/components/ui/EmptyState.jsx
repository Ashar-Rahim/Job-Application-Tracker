import { clsx } from "clsx";

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={clsx("flex flex-col items-center px-6 py-14 text-center", className)}>
      {Icon && (
        <div className="mb-4 grid size-11 place-items-center rounded-full border border-line bg-canvas text-ink-subtle">
          <Icon className="size-5" strokeWidth={1.75} />
        </div>
      )}
      <h3 className="text-[0.9375rem] font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-subtle">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

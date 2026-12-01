import { clsx } from "clsx";

import { Spinner } from "./Spinner";

const VARIANTS = {
  primary:
    "bg-primary text-white shadow-card hover:bg-primary-hover disabled:bg-primary/50",
  secondary:
    "bg-surface text-ink border border-line hover:bg-surface-muted hover:border-line-strong disabled:text-ink-faint",
  ghost: "text-ink-muted hover:bg-surface-muted hover:text-ink disabled:text-ink-faint",
  danger: "bg-danger text-white shadow-card hover:bg-danger/90 disabled:bg-danger/50",
};

const SIZES = {
  sm: "h-8 px-3 text-[0.8125rem] gap-1.5",
  md: "h-9 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-[0.9375rem] gap-2",
};

export function Button({
  as: Component = "button",
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  type,
  ...props
}) {
  return (
    <Component
      type={Component === "button" ? (type ?? "button") : type}
      disabled={Component === "button" ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      className={clsx(
        "inline-flex items-center justify-center rounded-[var(--radius-control)] font-medium whitespace-nowrap",
        "transition-colors duration-150 disabled:cursor-not-allowed",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Spinner size="sm" className="-ml-0.5" />}
      {children}
    </Component>
  );
}

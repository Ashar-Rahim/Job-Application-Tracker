import { clsx } from "clsx";

const SIZES = { sm: "size-3.5 border-[1.5px]", md: "size-5 border-2", lg: "size-7 border-2" };

export function Spinner({ size = "md", className, label = "Loading" }) {
  return (
    <span
      role="status"
      aria-label={label}
      className={clsx(
        "inline-block animate-spin rounded-full border-current border-r-transparent opacity-80",
        SIZES[size],
        className,
      )}
    />
  );
}

export function FullPageSpinner({ label }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas text-ink-subtle">
      <div className="flex flex-col items-center gap-3">
        <Spinner size="lg" label={label} />
        {label && <p className="text-sm">{label}…</p>}
      </div>
    </div>
  );
}

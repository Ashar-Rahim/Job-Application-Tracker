import { clsx } from "clsx";
import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

/**
 * Accessible modal built on native <dialog>: focus trapping, Esc to close,
 * inert background and top-layer stacking come from the browser.
 */
export function Modal({ open, onClose, title, description, footer, size = "md", children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const widths = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // keep React state the source of truth
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose?.(); // backdrop click
      }}
      className={clsx(
        "m-auto w-[calc(100%-2rem)] rounded-[var(--radius-card)] border border-line bg-surface p-0 text-ink shadow-overlay",
        "backdrop:bg-ink/30 backdrop:backdrop-blur-[2px]",
        widths[size],
      )}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <header className={clsx("flex items-start justify-between gap-4 px-6 py-4", children && "border-b border-line")}>
            <div>
              <h2 id={titleId} className="text-base font-semibold">{title}</h2>
              {description && <p className="mt-0.5 text-sm text-ink-subtle">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="-mr-2 rounded-md p-1.5 text-ink-faint hover:bg-surface-muted hover:text-ink"
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </header>
          {children && <div className="overflow-y-auto px-6 py-5">{children}</div>}
          {footer && (
            <footer className="flex justify-end gap-2 border-t border-line bg-canvas/60 px-6 py-3.5">{footer}</footer>
          )}
        </div>
      )}
    </dialog>
  );
}

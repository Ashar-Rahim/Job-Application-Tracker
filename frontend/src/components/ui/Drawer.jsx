import { clsx } from "clsx";
import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

/**
 * Right-hand slide-over built on native <dialog> (focus trap, Esc, inert page).
 * The page underneath stays rendered and visible, so list context is preserved.
 * Closing is always delegated to `onClose`, which lets the caller guard unsaved changes.
 */
export function Drawer({ open, onClose, title, subtitle, actions, footer, width = "max-w-xl", children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose?.();
      }}
      className={clsx(
        "fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full border-l border-line bg-surface p-0 text-ink shadow-overlay",
        "transition-[translate,opacity] duration-200 ease-out starting:open:translate-x-8 starting:open:opacity-0",
        "backdrop:bg-ink/20",
        width,
      )}
    >
      {open && (
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div className="min-w-0">
              <h2 id={titleId} className="truncate text-lg font-semibold">{title}</h2>
              {subtitle && <p className="mt-0.5 truncate text-sm text-ink-subtle">{subtitle}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {actions}
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-1.5 text-ink-faint hover:bg-surface-muted hover:text-ink"
                aria-label="Close panel"
              >
                <X className="size-4" />
              </button>
            </div>
          </header>
          <div className="flex-1 overflow-y-auto">{children}</div>
          {footer && <footer className="flex items-center gap-2 border-t border-line bg-canvas/60 px-6 py-3.5">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

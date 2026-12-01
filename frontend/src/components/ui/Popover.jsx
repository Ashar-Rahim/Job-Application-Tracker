import { clsx } from "clsx";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/**
 * Minimal popover: click to toggle, closes on outside click / Esc / scroll / `close()`.
 *   <Popover trigger={(props) => <button {...props}>…</button>}>{(close) => …}</Popover>
 *
 * The panel is `position: fixed` relative to the trigger's viewport rect, so it is
 * never clipped by scroll containers (e.g. a horizontally scrolling table), and it
 * flips upward when there isn't room below.
 */
export function Popover({ trigger, children, align = "start", className }) {
  const [pos, setPos] = useState(null); // null = closed
  const root = useRef(null);
  const id = useId();
  const open = pos !== null;

  function place() {
    const rect = root.current.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const up = below < 260 && rect.top > below;
    setPos({
      ...(up ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      ...(align === "end" ? { right: window.innerWidth - rect.right } : { left: rect.left }),
    });
  }

  useEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    const onDown = (e) => !root.current?.contains(e.target) && close();
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
        root.current?.querySelector("[aria-haspopup]")?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <div ref={root} className="inline-block">
      {trigger({
        "aria-haspopup": "true",
        "aria-expanded": open,
        "aria-controls": id,
        onClick: (e) => {
          e.stopPropagation();
          if (open) setPos(null);
          else place();
        },
      })}
      {open && (
        <div
          id={id}
          style={pos}
          className={clsx(
            "fixed z-50 min-w-48 rounded-[var(--radius-control)] border border-line bg-surface p-1 shadow-overlay",
            className,
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {children(() => setPos(null))}
        </div>
      )}
    </div>
  );
}

/** Toolbar button that opens a checkbox list. Shows a count badge when values are selected. */
export function MultiSelectMenu({ label, options, value, onChange, renderOption }) {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <Popover
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className={clsx(
            "inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] border px-3 text-sm font-medium transition-colors",
            value.length
              ? "border-primary-ring bg-primary-soft text-primary"
              : "border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink",
          )}
        >
          {label}
          {value.length > 0 && (
            <span className="num grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[0.6875rem] text-white">
              {value.length}
            </span>
          )}
          <ChevronDown className="size-3.5 opacity-60" />
        </button>
      )}
    >
      {() => (
        <div role="group" aria-label={label}>
          {options.map((o) => {
            const checked = value.includes(o.value);
            return (
              <label
                key={o.value}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm hover:bg-surface-muted"
              >
                <input type="checkbox" className="size-3.5 accent-primary" checked={checked} onChange={() => toggle(o.value)} />
                <span className="flex-1">{renderOption ? renderOption(o) : o.label}</span>
              </label>
            );
          })}
          {value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="mt-1 w-full rounded-md border-t border-line px-2.5 pt-2 pb-1.5 text-left text-xs font-medium text-ink-subtle hover:text-ink"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </Popover>
  );
}

/** Single-choice menu list (used for sort and row status). */
export function MenuOptions({ options, value, onSelect, close }) {
  return (
    <ul role="menu">
      {options.map((o) => (
        <li key={o.value} role="none">
          <button
            type="button"
            role="menuitemradio"
            aria-checked={o.value === value}
            onClick={() => {
              onSelect(o.value);
              close();
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-surface-muted"
          >
            <span className="flex-1">{o.render ?? o.label}</span>
            {o.value === value && <Check className="size-3.5 text-primary" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

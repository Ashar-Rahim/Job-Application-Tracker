import { clsx } from "clsx";
import { ArrowDown, ArrowUp, Check, ChevronDown, GripVertical, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { BULLET_WORDS, lintBullet } from "@/lib/bulletLint";
import { insertAt, move, removeAt, setAt } from "@/lib/list";

const iconBtn =
  "rounded-md p-1.5 text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink disabled:pointer-events-none disabled:opacity-30";

/** Collapsible card for one entry (a job, a degree, a project) with reorder + remove. */
export function EntryCard({ title, subtitle, index, count, onMove, onRemove, defaultOpen = false, hasError, children }) {
  const [open, setOpen] = useState(defaultOpen);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className={clsx("rounded-[var(--radius-card)] border bg-surface", hasError ? "border-danger/50" : "border-line")}>
      <div className="flex items-center gap-1 py-2 pr-2 pl-3">
        <GripVertical className="size-4 shrink-0 text-ink-faint" aria-hidden />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className={clsx("truncate text-sm font-medium", title ? "text-ink" : "text-ink-faint italic")}>{title || "Untitled"}</div>
            {subtitle && <div className="truncate text-xs text-ink-subtle">{subtitle}</div>}
          </div>
          <ChevronDown className={clsx("size-4 shrink-0 text-ink-faint transition-transform", open && "rotate-180")} />
        </button>
        {confirming ? (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>Keep</Button>
            <Button size="sm" variant="danger" onClick={onRemove}>Remove</Button>
          </div>
        ) : (
          <>
            <button type="button" className={iconBtn} onClick={() => onMove(index - 1)} disabled={index === 0} aria-label="Move up">
              <ArrowUp className="size-3.5" />
            </button>
            <button type="button" className={iconBtn} onClick={() => onMove(index + 1)} disabled={index === count - 1} aria-label="Move down">
              <ArrowDown className="size-3.5" />
            </button>
            <button type="button" className={clsx(iconBtn, "hover:bg-danger-soft hover:text-danger")} onClick={() => setConfirming(true)} aria-label="Remove">
              <Trash2 className="size-3.5" />
            </button>
          </>
        )}
      </div>
      {open && <div className="space-y-4 border-t border-line px-4 py-4">{children}</div>}
    </div>
  );
}

/** Editable list of entries with "Add" — `render(item, i, patch)` draws the fields. */
export function EntryList({ items, onChange, blank, addLabel, describe, errorsFor, render }) {
  const [openIndex, setOpenIndex] = useState(null);
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const { title, subtitle } = describe(item);
        return (
          <EntryCard
            key={item._key ?? i}
            index={i}
            count={items.length}
            title={title}
            subtitle={subtitle}
            defaultOpen={openIndex === i || items.length === 1 || !!errorsFor?.(i)}
            hasError={!!errorsFor?.(i)}
            onMove={(to) => onChange(move(items, i, to))}
            onRemove={() => onChange(removeAt(items, i))}
          >
            {render(item, i, (patch) => onChange(setAt(items, i, { ...item, ...patch })))}
          </EntryCard>
        );
      })}
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          onChange([...items, blank()]);
          setOpenIndex(items.length);
        }}
      >
        <Plus className="size-3.5" /> {addLabel}
      </Button>
    </div>
  );
}

/** <input type="month"> bound to "YYYY-MM" strings (accepts stored "YYYY" / "YYYY-MM-DD"). */
export function MonthInput({ value, onChange, ...props }) {
  const v = !value ? "" : value.length === 4 ? `${value}-01` : value.slice(0, 7);
  return <Input type="month" className="num" value={v} onChange={(e) => onChange(e.target.value)} {...props} />;
}

function Hint({ ok, children }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[0.6875rem] font-medium",
        ok ? "bg-success-soft text-success" : "bg-status-interview-bg text-status-interview-fg",
      )}
    >
      {ok ? <Check className="size-3" /> : <span aria-hidden>!</span>}
      {children}
    </span>
  );
}

/** Live checks for one bullet, mirroring the scorer's Impact & Metrics rules. */
export function BulletHints({ text }) {
  const r = lintBullet(text);
  if (r.empty) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5" aria-live="polite">
      <Hint ok={r.verb}>{r.verb ? "Action verb" : `Start with a strong verb${r.firstWord ? ` (not “${r.firstWord}”)` : ""}`}</Hint>
      <Hint ok={r.metric}>{r.metric ? "Quantified" : "Add a number: %, $, time, scale"}</Hint>
      {r.weak && <Hint ok={false}>Avoid “{r.weak}”</Hint>}
      {r.length !== "ok" && (
        <Hint ok={false}>
          {r.length === "short" ? `Too short (${r.wordCount} words)` : `Too long (${r.wordCount} words)`} · aim {BULLET_WORDS.min}–{BULLET_WORDS.max}
        </Hint>
      )}
    </div>
  );
}

/** Bullet list editor with per-bullet hints, reordering and Enter-to-add. */
export function BulletEditor({ bullets = [], onChange, error, placeholder = "Led … resulting in …", max = 12 }) {
  const focusLater = (i) => setTimeout(() => document.querySelector(`[data-bullet="${i}"]`)?.focus(), 0);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[0.8125rem] font-medium text-ink">Achievements</span>
        <span className="num text-xs text-ink-faint">{bullets.length}/{max}</span>
      </div>
      <ol className="space-y-3">
        {bullets.map((b, i) => (
          <li key={i} className="group">
            <div className="flex items-start gap-1.5">
              <span className="num mt-2 w-4 shrink-0 text-right text-xs text-ink-faint">{i + 1}</span>
              <textarea
                data-bullet={i}
                rows={2}
                value={b}
                placeholder={placeholder}
                onChange={(e) => onChange(setAt(bullets, i, e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (bullets.length < max) {
                      onChange(insertAt(bullets, i + 1, ""));
                      focusLater(i + 1);
                    }
                  } else if (e.key === "Backspace" && b === "" && bullets.length > 1) {
                    e.preventDefault();
                    onChange(removeAt(bullets, i));
                    focusLater(Math.max(0, i - 1));
                  }
                }}
                className="block min-h-9 w-full resize-y rounded-[var(--radius-control)] border border-line bg-surface px-3 py-1.5 text-sm leading-6 text-ink placeholder:text-ink-faint hover:border-line-strong focus:border-primary focus:ring-3 focus:ring-primary-ring/60 focus:outline-none"
              />
              <div className="flex shrink-0 flex-col opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                <button type="button" className={iconBtn} onClick={() => onChange(move(bullets, i, i - 1))} disabled={i === 0} aria-label={`Move bullet ${i + 1} up`}>
                  <ArrowUp className="size-3" />
                </button>
                <button type="button" className={clsx(iconBtn, "hover:text-danger")} onClick={() => onChange(removeAt(bullets, i))} aria-label={`Remove bullet ${i + 1}`}>
                  <X className="size-3" />
                </button>
              </div>
            </div>
            <div className="pl-5.5">
              <BulletHints text={b} />
            </div>
          </li>
        ))}
      </ol>
      {error && <p className="mt-1.5 text-[0.8125rem] text-danger">{error}</p>}
      {bullets.length < max && (
        <button
          type="button"
          onClick={() => {
            onChange([...bullets, ""]);
            focusLater(bullets.length);
          }}
          className="mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-sm font-medium text-primary hover:bg-primary-soft"
        >
          <Plus className="size-3.5" /> Add bullet
        </button>
      )}
    </div>
  );
}

/** Tag input: Enter / comma adds, Backspace on empty removes last, case-insensitive dedupe. */
export function TagInput({ value = [], onChange, placeholder, max = 60, label }) {
  const [text, setText] = useState("");
  const add = (raw) => {
    const parts = raw.split(",").map((t) => t.trim()).filter(Boolean);
    if (!parts.length) return;
    const seen = new Set(value.map((v) => v.toLowerCase()));
    const next = [...value];
    parts.forEach((p) => {
      if (!seen.has(p.toLowerCase()) && next.length < max) {
        seen.add(p.toLowerCase());
        next.push(p.slice(0, 60));
      }
    });
    onChange(next);
    setText("");
  };
  return (
    <div className="rounded-[var(--radius-control)] border border-line bg-surface p-1.5 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary-ring/60">
      <ul className="flex flex-wrap gap-1.5" aria-label={label}>
        {value.map((t, i) => (
          <li key={t} className="inline-flex items-center gap-1 rounded-md bg-surface-muted py-0.5 pr-1 pl-2 text-sm text-ink">
            {t}
            <button type="button" onClick={() => onChange(removeAt(value, i))} className="rounded p-0.5 text-ink-faint hover:text-danger" aria-label={`Remove ${t}`}>
              <X className="size-3" />
            </button>
          </li>
        ))}
        <li className="min-w-32 flex-1">
          <input
            value={text}
            aria-label={label}
            placeholder={value.length ? "" : placeholder}
            onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setText(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(text);
              } else if (e.key === "Backspace" && !text && value.length) {
                onChange(value.slice(0, -1));
              }
            }}
            onBlur={() => add(text)}
            className="h-7 w-full bg-transparent px-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
          />
        </li>
      </ul>
    </div>
  );
}

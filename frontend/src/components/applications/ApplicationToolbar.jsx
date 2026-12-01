import { ArrowUpDown, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/Field";
import { MenuOptions, MultiSelectMenu, Popover } from "@/components/ui/Popover";
import { StatusPill } from "@/components/ui/StatusPill";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

import { APPLICATION_STATUSES, SORT_OPTIONS, WORK_MODES, sortLabel } from "./options";

/**
 * Search is local state for instant typing, pushed to the URL 300ms after the last
 * keystroke (with `replace`, so typing doesn't flood browser history). If the URL
 * changes underneath (Back button, "Clear filters"), the input follows.
 */
function SearchBox({ value, onCommit }) {
  const [text, setText] = useState(value);
  const debounced = useDebouncedValue(text, 300);
  const lastCommitted = useRef(value);

  useEffect(() => {
    if (debounced.trim() !== lastCommitted.current) {
      lastCommitted.current = debounced.trim();
      onCommit(debounced.trim());
    }
  }, [debounced, onCommit]);

  useEffect(() => {
    if (value !== lastCommitted.current) {
      lastCommitted.current = value;
      setText(value);
    }
  }, [value]);

  return (
    <div className="relative min-w-0 flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" />
      <Input
        type="search"
        aria-label="Search applications"
        placeholder="Search company, role, location, notes"
        className="pr-8 pl-9 [&::-webkit-search-cancel-button]:hidden"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && text && (e.stopPropagation(), setText(""))}
      />
      {text && (
        <button
          type="button"
          onClick={() => setText("")}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-ink-faint hover:text-ink"
          aria-label="Clear search"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function ApplicationToolbar({ filters, isFetching }) {
  const { search, status, workMode, ordering, update, activeFilterCount, clearFilters } = filters;

  return (
    <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:flex-wrap sm:items-center">
      <SearchBox value={search} onCommit={(q) => update({ search: q }, { replace: true })} />

      <div className="flex flex-wrap items-center gap-2">
        <MultiSelectMenu
          label="Status"
          options={APPLICATION_STATUSES}
          value={status}
          onChange={(v) => update({ status: v })}
          renderOption={(o) => <StatusPill status={o.value} size="sm" />}
        />
        <MultiSelectMenu
          label="Work mode"
          options={WORK_MODES}
          value={workMode}
          onChange={(v) => update({ work_mode: v })}
        />

        <Popover
          align="end"
          trigger={(props) => (
            <button
              type="button"
              {...props}
              className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              <ArrowUpDown className="size-3.5" />
              <span className="hidden sm:inline">{sortLabel(ordering)}</span>
              <span className="sm:hidden">Sort</span>
            </button>
          )}
        >
          {(close) => (
            <MenuOptions options={SORT_OPTIONS} value={ordering} onSelect={(v) => update({ ordering: v })} close={close} />
          )}
        </Popover>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearFilters}
            className="h-9 rounded-[var(--radius-control)] px-2.5 text-sm font-medium text-ink-subtle hover:bg-surface-muted hover:text-ink"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="hidden h-4 items-center sm:ml-auto sm:flex" aria-live="polite">
        {isFetching && <span className="text-xs text-ink-faint">Updating…</span>}
      </div>
    </div>
  );
}

import { clsx } from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatNumber } from "@/lib/format";
import { pageWindow } from "@/lib/pagination";

export function Pagination({ page, pageSize, count, pageSizes, onPage, onPageSize }) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const first = count === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(count, page * pageSize);

  const btn =
    "grid h-8 min-w-8 place-items-center rounded-md px-2 text-sm transition-colors disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row sm:px-6">
      <div className="flex items-center gap-3 text-sm text-ink-subtle">
        <span className="num">
          {formatNumber(first)}–{formatNumber(last)} of {formatNumber(count)}
        </span>
        {onPageSize && (
          <label className="flex items-center gap-1.5">
            <span className="sr-only sm:not-sr-only">Rows</span>
            <select
              className="select-chevron num h-8 rounded-md border border-line bg-surface pr-7 pl-2 text-sm text-ink hover:border-line-strong"
              value={pageSize}
              onChange={(e) => onPageSize(Number(e.target.value))}
            >
              {pageSizes.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <nav aria-label="Pagination" className="flex items-center gap-1">
        <button type="button" className={clsx(btn, "text-ink-muted hover:bg-surface-muted")} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </button>
        {pageWindow(page, totalPages).map((p) =>
          typeof p === "string" ? (
            <span key={p} className="px-1 text-ink-faint">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={clsx(btn, "num", p === page ? "bg-ink font-medium text-white" : "text-ink-muted hover:bg-surface-muted")}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" className={clsx(btn, "text-ink-muted hover:bg-surface-muted")} disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="size-4" />
        </button>
      </nav>
    </div>
  );
}

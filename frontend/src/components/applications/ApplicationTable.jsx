import { clsx } from "clsx";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, MapPin } from "lucide-react";

import { MenuOptions, Popover } from "@/components/ui/Popover";
import { StatusPill } from "@/components/ui/StatusPill";
import { labelFor } from "@/lib/constants";
import { formatDate, formatNumber, formatRelative, formatSalaryRange } from "@/lib/format";

import { APPLICATION_STATUSES, WORK_MODES } from "./options";

/** "Remote" + REMOTE shouldn't read "Remote · Remote". */
function placeParts(app) {
  const mode = labelFor(WORK_MODES, app.work_mode);
  const sameAsMode = mode && app.location && app.location.trim().toLowerCase() === mode.toLowerCase();
  return { location: app.location || (mode ? "" : "—"), mode: sameAsMode ? "" : mode };
}

function LocationCell({ app }) {
  const { location, mode } = placeParts(app);
  return (
    <>
      {location || mode}
      {location && mode && <div className="text-xs text-ink-subtle">{mode}</div>}
    </>
  );
}

const STATUS_MENU = APPLICATION_STATUSES.map((s) => ({ ...s, render: <StatusPill status={s.value} size="sm" /> }));

/** Inline status changer: change pipeline stage without opening the drawer. */
function StatusCell({ app, onStatusChange }) {
  return (
    <Popover
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`Status: ${labelFor(APPLICATION_STATUSES, app.status)}. Change status`}
          className="group inline-flex items-center gap-1 rounded-full"
        >
          <StatusPill status={app.status} />
          <ChevronDown className="size-3.5 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
        </button>
      )}
    >
      {(close) => (
        <MenuOptions options={STATUS_MENU} value={app.status} onSelect={(s) => s !== app.status && onStatusChange(app, s)} close={close} />
      )}
    </Popover>
  );
}

function SortHeader({ field, ordering, onSort, align = "left", children }) {
  const active = ordering === field || ordering === `-${field}`;
  const desc = ordering === `-${field}`;
  // First click on a new column: numbers/dates descending, text ascending.
  const firstDir = ["applied_date", "updated_at", "salary_max"].includes(field) ? `-${field}` : field;
  const next = !active ? firstDir : desc ? field : `-${field}`;
  const Icon = desc ? ArrowDown : ArrowUp;
  return (
    <th
      scope="col"
      aria-sort={active ? (desc ? "descending" : "ascending") : "none"}
      className={clsx("px-4 py-2.5 first:pl-6 last:pr-6", align === "right" && "text-right")}
    >
      <button
        type="button"
        onClick={() => onSort(next)}
        className={clsx(
          "eyebrow inline-flex items-center gap-1 rounded hover:text-ink",
          active && "text-ink",
          align === "right" && "flex-row-reverse",
        )}
      >
        {children}
        <Icon className={clsx("size-3", active ? "opacity-100" : "opacity-0")} />
      </button>
    </th>
  );
}

function CompanyCell({ app }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        <span className="truncate font-medium text-ink">{app.company_name}</span>
        {app.job_url && (
          <a
            href={app.job_url}
            target="_blank"
            rel="noreferrer noopener"
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 text-ink-faint hover:text-primary"
            aria-label={`Open job posting for ${app.company_name}`}
          >
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
      <div className="truncate text-ink-subtle">{app.role_title}</div>
    </div>
  );
}

export function ApplicationTable({ rows, ordering, onSort, onOpen, onStatusChange, selectedId, dimmed }) {
  return (
    <div className={clsx("transition-opacity", dimmed && "opacity-60")}>
      {/* Desktop / tablet: table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full table-fixed text-sm">
          <colgroup>
            <col className="w-[28%]" />
            <col className="w-[15%]" />
            <col className="w-[15%]" />
            <col className="w-[15%]" />
            <col className="w-[13%]" />
            <col className="w-[14%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-line bg-canvas text-left">
              <SortHeader field="company_name" ordering={ordering} onSort={onSort}>Company</SortHeader>
              <th scope="col" className="eyebrow px-4 py-2.5">Status</th>
              <th scope="col" className="eyebrow px-4 py-2.5">Location</th>
              <SortHeader field="salary_max" ordering={ordering} onSort={onSort} align="right">Salary</SortHeader>
              <SortHeader field="applied_date" ordering={ordering} onSort={onSort} align="right">Applied</SortHeader>
              <SortHeader field="updated_at" ordering={ordering} onSort={onSort} align="right">Updated</SortHeader>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((app) => (
              <tr
                key={app.id}
                onClick={() => onOpen(app.id)}
                className={clsx(
                  "cursor-pointer transition-colors hover:bg-canvas",
                  String(selectedId) === String(app.id) && "bg-primary-soft/50 hover:bg-primary-soft/60",
                )}
              >
                <td className="py-3 pr-4 pl-6">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(app.id);
                    }}
                    className="block w-full text-left"
                  >
                    <CompanyCell app={app} />
                  </button>
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <StatusCell app={app} onStatusChange={onStatusChange} />
                  {app.interview_count > 0 && (
                    <div className="num mt-1 text-xs text-ink-subtle">
                      {formatNumber(app.interview_count)} interview{app.interview_count === 1 ? "" : "s"}
                    </div>
                  )}
                </td>
                <td className="truncate px-4 py-3 text-ink-muted">
                  <LocationCell app={app} />
                </td>
                <td className="num px-4 py-3 text-right whitespace-nowrap text-ink">{formatSalaryRange(app.salary_min, app.salary_max, app.currency)}</td>
                <td className="num px-4 py-3 text-right whitespace-nowrap text-ink-muted">{formatDate(app.applied_date)}</td>
                <td className="num py-3 pr-6 pl-4 text-right whitespace-nowrap text-ink-subtle" title={formatDate(app.updated_at)}>
                  {formatRelative(app.updated_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: cards */}
      <ul className="divide-y divide-line md:hidden">
        {rows.map((app) => (
          <li key={app.id}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpen(app.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(app.id))}
              className="block w-full px-4 py-3.5 text-left active:bg-canvas"
            >
              <div className="flex items-start justify-between gap-3">
                <CompanyCell app={app} />
                <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                  <StatusCell app={app} onStatusChange={onStatusChange} />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-ink-subtle">
                {(app.location || app.work_mode) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" />
                    {[placeParts(app).location, placeParts(app).mode].filter((x) => x && x !== "—").join(" · ")}
                  </span>
                )}
                {(app.salary_min || app.salary_max) && (
                  <span className="num">{formatSalaryRange(app.salary_min, app.salary_max, app.currency)}</span>
                )}
                {app.applied_date && <span className="num">Applied {formatDate(app.applied_date)}</span>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

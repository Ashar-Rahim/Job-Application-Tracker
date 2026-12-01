import { Briefcase, Plus, SearchX } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { parseApiError } from "@/api/errors";
import { ApplicationDrawer } from "@/components/applications/ApplicationDrawer";
import { ApplicationTable } from "@/components/applications/ApplicationTable";
import { ApplicationToolbar } from "@/components/applications/ApplicationToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { Spinner } from "@/components/ui/Spinner";
import { PAGE_SIZES, useApplicationFilters } from "@/hooks/useApplicationFilters";
import { useApplicationList, useQuickStatus } from "@/hooks/useApplicationsQuery";
import { formatNumber } from "@/lib/format";

export default function ApplicationsPage() {
  const filters = useApplicationFilters();
  const { apiParams, page, pageSize, ordering, editId, isNew, update, activeFilterCount, clearFilters } = filters;
  const list = useApplicationList(apiParams);
  const quickStatus = useQuickStatus();
  const [rowError, setRowError] = useState(null);

  const data = list.data;
  const rows = data?.results ?? [];
  const count = data?.count ?? 0;

  // Out-of-range page (e.g. last item on the last page was deleted): step back.
  useEffect(() => {
    if (data && rows.length === 0 && page > 1) update({ page: Math.max(1, data.total_pages) }, { replace: true });
  }, [data, rows.length, page, update]);
  useEffect(() => {
    if (list.isError && list.error?.response?.status === 404 && page > 1) update({ page: 1 }, { replace: true });
  }, [list.isError, list.error, page, update]);

  // Drawer state lives in the URL so it survives reloads and plays well with Back.
  // Opening pushes a history entry, so the browser Back button closes the drawer.
  const openApp = useCallback((id) => update({ edit: id, new: null }), [update]);
  const openNew = () => update({ new: "1", edit: null });
  const closeDrawer = useCallback(() => update({ edit: null, new: null }), [update]);
  const onCreated = useCallback((id) => update({ new: null, edit: id }, { replace: true }), [update]);

  // Keyboard: "n" opens a new application (ignored while typing).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest("input, textarea, select, [contenteditable], dialog")) return;
      e.preventDefault();
      update({ new: "1", edit: null });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [update]);

  const onStatusChange = (app, status) => {
    setRowError(null);
    quickStatus.mutate(
      { id: app.id, status },
      { onError: (err) => setRowError(`Couldn't update ${app.company_name}: ${parseApiError(err).message}`) },
    );
  };

  const isFirstLoad = list.isPending;
  const noDataAtAll = data && count === 0 && activeFilterCount === 0;

  return (
    <>
      <PageHeader
        title="Applications"
        description={
          data && count > 0 ? (
            <span className="num">{formatNumber(count)} {activeFilterCount ? "matching" : "tracked"} role{count === 1 ? "" : "s"}</span>
          ) : (
            "Every role you're tracking, from saved to signed."
          )
        }
        actions={
          <Button onClick={openNew} title="New application (N)">
            <Plus className="size-4" /> New application
          </Button>
        }
      />

      {rowError && <Alert className="mb-4">{rowError}</Alert>}

      <Card padded={false} className="overflow-hidden">
        {!noDataAtAll && <ApplicationToolbar filters={filters} isFetching={list.isFetching && !isFirstLoad} />}

        {isFirstLoad ? (
          <div className="grid place-items-center py-24 text-ink-faint"><Spinner /></div>
        ) : list.isError && !data ? (
          <div className="p-6">
            <Alert>{parseApiError(list.error).message}</Alert>
          </div>
        ) : noDataAtAll ? (
          <EmptyState
            icon={Briefcase}
            title="No applications yet"
            description="Add the roles you're interested in and move them through your pipeline."
            action={
              <Button onClick={openNew}>
                <Plus className="size-4" /> Add your first application
              </Button>
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No matches"
            description="No applications match these filters."
            action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
          />
        ) : (
          <>
            <ApplicationTable
              rows={rows}
              ordering={ordering}
              onSort={(o) => update({ ordering: o })}
              onOpen={openApp}
              onStatusChange={onStatusChange}
              selectedId={editId}
              dimmed={list.isPlaceholderData}
            />
            <Pagination
              page={page}
              pageSize={pageSize}
              count={count}
              pageSizes={PAGE_SIZES}
              onPage={(p) => {
                update({ page: p });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onPageSize={(s) => update({ page_size: s })}
            />
          </>
        )}
      </Card>

      <ApplicationDrawer editId={editId} isNew={isNew} onClose={closeDrawer} onCreated={onCreated} />
    </>
  );
}

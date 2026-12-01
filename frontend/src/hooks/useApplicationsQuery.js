import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as jobs from "@/api/jobs";

/**
 * Query keys
 *   ["applications", "list", "<query string>"]   one per filter/sort/page combination
 *   ["applications", "detail", id]
 *
 * Cache strategy — keep the table stable while the user works:
 *   - EDITS (status, fields, interviews) patch the affected row in every cached
 *     list page in place, and mark lists stale WITHOUT refetching. Under the
 *     default "recently updated" sort a refetch would yank the row off the page
 *     the user is looking at. The new order shows up on the next page/filter
 *     change or window focus.
 *   - CREATE / DELETE change counts and pagination, so lists refetch immediately.
 */
export const appKeys = {
  all: ["applications"],
  lists: ["applications", "list"],
  list: (qs) => ["applications", "list", qs],
  detail: (id) => ["applications", "detail", String(id)],
};

export function useApplicationList(apiParams) {
  const qs = apiParams.toString();
  return useQuery({
    queryKey: appKeys.list(qs),
    queryFn: ({ signal }) => jobs.listApplications(apiParams, { signal }),
    placeholderData: keepPreviousData, // keep the table on screen while the next page/filter loads
  });
}

export function useApplication(id) {
  return useQuery({
    queryKey: appKeys.detail(id),
    queryFn: ({ signal }) => jobs.getApplication(id, { signal }),
    enabled: id != null,
  });
}

/** Replace one row (matched by id) in every cached list page. */
export function patchListRows(qc, record) {
  if (!record?.id) return;
  qc.setQueriesData({ queryKey: appKeys.lists }, (page) =>
    page?.results ? { ...page, results: page.results.map((a) => (a.id === record.id ? { ...a, ...record } : a)) } : page,
  );
}

/** After an edit: refresh the detail now, lists later (no reshuffle under the user's cursor). */
function settleEdit(qc, appId) {
  qc.invalidateQueries({ queryKey: appKeys.lists, refetchType: "none" });
  if (appId != null) return qc.invalidateQueries({ queryKey: appKeys.detail(appId) });
}

// --- Applications --------------------------------------------------------------
export function useCreateApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: jobs.createApplication,
    onSuccess: (created) => qc.setQueryData(appKeys.detail(created.id), created),
    onSettled: () => qc.invalidateQueries({ queryKey: appKeys.lists }),
  });
}

export function useUpdateApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }) => jobs.updateApplication(id, patch),
    onSuccess: (saved) => {
      qc.setQueryData(appKeys.detail(saved.id), saved);
      patchListRows(qc, saved);
    },
    onSettled: (_d, _e, { id }) => settleEdit(qc, id),
  });
}

export function useDeleteApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => jobs.deleteApplication(id),
    onSuccess: (_d, id) => qc.removeQueries({ queryKey: appKeys.detail(id) }),
    onSettled: () => qc.invalidateQueries({ queryKey: appKeys.lists }),
  });
}

/** Status change from a table row: optimistic, rolled back on error, row never moves. */
export function useQuickStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => jobs.updateApplication(id, { status }),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: appKeys.lists });
      const snapshot = qc.getQueriesData({ queryKey: appKeys.lists });
      patchListRows(qc, { id, status });
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSuccess: (saved) => {
      qc.setQueryData(appKeys.detail(saved.id), saved);
      patchListRows(qc, saved);
    },
    onSettled: (_d, _e, { id }) => settleEdit(qc, id),
  });
}

// --- Interview stages (all scoped to one application) --------------------------
export function useInterviewMutations(appId) {
  const qc = useQueryClient();
  const opts = { onSettled: () => settleEdit(qc, appId) };
  return {
    create: useMutation({ mutationFn: (data) => jobs.createInterview({ ...data, application: appId }), ...opts }),
    update: useMutation({ mutationFn: ({ id, patch }) => jobs.updateInterview(id, patch), ...opts }),
    remove: useMutation({ mutationFn: (id) => jobs.deleteInterview(id), ...opts }),
  };
}

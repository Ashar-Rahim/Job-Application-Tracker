import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * URL is the single source of truth for the workspace:
 *
 *   /applications?search=stripe&status=APPLIED&status=INTERVIEW&work_mode=REMOTE
 *                &ordering=-applied_date&page=2&page_size=20&edit=42
 *
 * Filter/sort/page keys are forwarded to the API verbatim; UI-only keys
 * (`edit`, `new`) control the drawer. Bookmarks, reloads and Back all restore
 * the exact view.
 */
export const DEFAULT_ORDERING = "-updated_at";
export const DEFAULT_PAGE_SIZE = 20;
export const PAGE_SIZES = [10, 20, 50];

const API_KEYS = ["search", "status", "work_mode", "ordering", "page", "page_size"];

export function useApplicationFilters() {
  const [params, setParams] = useSearchParams();

  const state = useMemo(
    () => ({
      search: params.get("search") ?? "",
      status: params.getAll("status"),
      workMode: params.getAll("work_mode"),
      ordering: params.get("ordering") ?? DEFAULT_ORDERING,
      page: Math.max(1, Number(params.get("page")) || 1),
      pageSize: PAGE_SIZES.includes(Number(params.get("page_size"))) ? Number(params.get("page_size")) : DEFAULT_PAGE_SIZE,
      editId: params.get("edit"),
      isNew: params.get("new") === "1",
    }),
    [params],
  );

  /** Only the keys the API understands, with defaults filled in. */
  const apiParams = useMemo(() => {
    const p = new URLSearchParams();
    API_KEYS.forEach((k) => params.getAll(k).forEach((v) => v && p.append(k, v)));
    if (!p.has("ordering")) p.set("ordering", DEFAULT_ORDERING);
    if (!p.has("page_size")) p.set("page_size", String(DEFAULT_PAGE_SIZE));
    return p;
  }, [params]);

  /**
   * Update keys. Arrays replace all values of a key; null/""/[] removes it.
   * Any filter/sort change resets to page 1 unless `page` is part of the update.
   */
  const update = useCallback(
    (changes, { replace = false } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const touchesFilters = Object.keys(changes).some((k) => ["search", "status", "work_mode", "ordering", "page_size"].includes(k));
          Object.entries(changes).forEach(([key, value]) => {
            next.delete(key);
            if (Array.isArray(value)) value.forEach((v) => next.append(key, v));
            else if (value !== null && value !== undefined && value !== "") next.set(key, String(value));
          });
          if (touchesFilters && !("page" in changes)) next.delete("page");
          if (next.get("page") === "1") next.delete("page");
          if (next.get("ordering") === DEFAULT_ORDERING) next.delete("ordering");
          if (next.get("page_size") === String(DEFAULT_PAGE_SIZE)) next.delete("page_size");
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  const activeFilterCount = state.status.length + state.workMode.length + (state.search ? 1 : 0);
  const clearFilters = useCallback(() => update({ search: null, status: [], work_mode: [] }), [update]);

  return { ...state, apiParams, update, activeFilterCount, clearFilters };
}

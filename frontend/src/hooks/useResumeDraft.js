import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { parseApiError } from "@/api/errors";
import { getResume, previewResume, updateResume } from "@/api/resumes";

/** Fields the builder edits (everything else on the record is server-owned). */
export const DRAFT_FIELDS = [
  "title", "template_key", "target_role",
  "full_name", "headline", "email", "phone", "location", "links",
  "summary", "skills", "experience", "education", "projects", "certifications",
  "is_shared_for_review",
];

const LIST_SECTIONS = ["links", "experience", "education", "projects", "certifications"];
let keySeq = 0;
/** Client-only stable key for list items (React keys survive reordering). The API ignores it. */
export const withKey = (item) => ({ _key: `k${++keySeq}`, ...item });

const pick = (obj) => {
  const d = Object.fromEntries(DRAFT_FIELDS.map((k) => [k, obj[k]]));
  LIST_SECTIONS.forEach((k) => (d[k] = (d[k] ?? []).map(withKey)));
  return d;
};

const PREVIEW_DELAY = 350;
const SAVE_DELAY = 1200;

/**
 * Local-first resume editing.
 *
 *  - `draft` is the source of truth while the builder is open; edits never wait on the network.
 *  - Live preview: 350ms after the last edit, POST the draft to /preview/ -> { html, score }.
 *    Stale responses are discarded (sequence numbers + AbortController).
 *  - Autosave: 1.2s after the last edit, PATCH the draft. Single-flight: edits made while a
 *    save is in flight are saved right after it finishes — nothing is dropped or reordered.
 *  - `flush()` saves immediately (used before PDF download and on leaving the page).
 *  - Validation errors (400) from either call surface as field errors keyed like
 *    "experience.0.company"; the last good preview stays on screen.
 */
export function useResumeDraft(id) {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["resumes", "detail", String(id)], queryFn: ({ signal }) => getResume(id, { signal }) });

  const [draft, setDraft] = useState(null);
  const [pageSize, setPageSize] = useState("A4");
  const [preview, setPreview] = useState({ html: null, score: null, loading: false });
  const [save, setSave] = useState({ status: "idle", at: null, error: null }); // idle|pending|saving|saved|error
  const [fieldErrors, setFieldErrors] = useState({});

  const draftRef = useRef(null);
  const savedRef = useRef(null); // JSON of the last successfully saved draft
  const inFlight = useRef(null);
  const saveTimer = useRef(null);
  const previewTimer = useRef(null);
  const previewSeq = useRef(0);
  const previewAbort = useRef(null);

  // Initialise once from the server record.
  useEffect(() => {
    if (query.data && draftRef.current === null) {
      const initial = pick(query.data);
      draftRef.current = initial;
      savedRef.current = JSON.stringify(initial);
      setDraft(initial);
    }
  }, [query.data]);

  const isDirty = useCallback(
    () => draftRef.current !== null && JSON.stringify(draftRef.current) !== savedRef.current,
    [],
  );

  // ---- preview --------------------------------------------------------------
  const runPreview = useCallback(async () => {
    if (!draftRef.current) return;
    const seq = ++previewSeq.current;
    previewAbort.current?.abort();
    const ctrl = new AbortController();
    previewAbort.current = ctrl;
    setPreview((p) => ({ ...p, loading: true }));
    try {
      const data = await previewResume(id, draftRef.current, { size: pageSize, signal: ctrl.signal });
      if (seq !== previewSeq.current) return; // a newer request superseded this one
      setPreview({ html: data.html, score: data.score, loading: false });
      setFieldErrors({});
    } catch (err) {
      if (seq !== previewSeq.current || err.code === "ERR_CANCELED") return;
      setPreview((p) => ({ ...p, loading: false }));
      if (err.response?.status === 400) setFieldErrors(parseApiError(err).fieldErrors);
    }
  }, [id, pageSize]);

  // First render once the draft exists, and again whenever the page size changes.
  const ready = draft !== null;
  useEffect(() => {
    if (ready) runPreview();
  }, [ready, runPreview]);

  // ---- save -----------------------------------------------------------------
  const flush = useCallback(async () => {
    clearTimeout(saveTimer.current);
    // Wait for any in-flight save, then save again if there are newer edits.
    while (inFlight.current) await inFlight.current.catch(() => {});
    if (!isDirty()) return true;

    const snapshot = draftRef.current;
    const body = JSON.stringify(snapshot);
    let ok = false;
    setSave((s) => ({ ...s, status: "saving", error: null }));
    inFlight.current = updateResume(id, snapshot);
    try {
      const saved = await inFlight.current;
      savedRef.current = body;
      qc.setQueryData(["resumes", "detail", String(id)], saved);
      qc.invalidateQueries({ queryKey: ["resumes", "list"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
      setFieldErrors({});
      setSave({ status: isDirty() ? "pending" : "saved", at: Date.now(), error: null });
      ok = true;
      return true;
    } catch (err) {
      const parsed = parseApiError(err);
      if (err.response?.status === 400) setFieldErrors(parsed.fieldErrors);
      setSave({ status: "error", at: null, error: parsed.message });
      return false;
    } finally {
      inFlight.current = null;
      // Edits arrived during a successful save: save them too. (After a failure we
      // wait for the next edit instead of hammering the API with the same bad draft.)
      if (ok && isDirty()) {
        clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => flushRef.current(), SAVE_DELAY);
      }
    }
  }, [id, qc, isDirty]);
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  /** Apply an edit: functional update over the whole draft. */
  const update = useCallback((fnOrPatch) => {
    setDraft((prev) => {
      const next = typeof fnOrPatch === "function" ? fnOrPatch(prev) : { ...prev, ...fnOrPatch };
      draftRef.current = next;
      return next;
    });
    setSave((s) => ({ ...s, status: "pending" }));
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => runPreviewRef.current(), PREVIEW_DELAY);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flushRef.current(), SAVE_DELAY);
  }, []);
  const runPreviewRef = useRef(runPreview);
  useEffect(() => {
    runPreviewRef.current = runPreview;
  }, [runPreview]);

  // Leaving the builder: save what's pending; warn on tab close if unsaved.
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (isDirty() || inFlight.current) {
        flushRef.current();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      clearTimeout(previewTimer.current);
      previewAbort.current?.abort();
      if (isDirty()) flushRef.current(); // route change inside the SPA
    };
  }, [isDirty]);

  return {
    query,
    draft,
    update,
    flush,
    save,
    fieldErrors,
    preview,
    pageSize,
    setPageSize,
    refreshPreview: runPreview,
  };
}

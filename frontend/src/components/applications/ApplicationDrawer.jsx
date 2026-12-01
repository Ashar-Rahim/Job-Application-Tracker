import { useQueryClient } from "@tanstack/react-query";
import { Check, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { parseApiError } from "@/api/errors";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  patchListRows,
  useApplication,
  useCreateApplication,
  useDeleteApplication,
  useUpdateApplication,
} from "@/hooks/useApplicationsQuery";
import { formatRelative } from "@/lib/format";

import { ApplicationForm } from "./ApplicationForm";
import { toPayload, validate } from "./formModel";
import { InterviewStages } from "./InterviewStages";

const FORM_ID = "application-form";

/**
 * Slide-over for creating/editing an application and logging interviews.
 *   editId  -> edit that record      isNew -> blank form      neither -> closed
 * The table stays rendered behind it; closing just clears the URL key.
 */
export function ApplicationDrawer({ editId, isNew, onClose, onCreated }) {
  const open = Boolean(editId || isNew);
  const qc = useQueryClient();
  const detail = useApplication(isNew ? null : editId);
  const create = useCreateApplication();
  const update = useUpdateApplication();
  const remove = useDeleteApplication();

  const [form, setForm] = useState({ values: null, dirty: false });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [version, setVersion] = useState(0); // bump to reset the form to the saved record
  const [savedAt, setSavedAt] = useState(null);
  const [confirm, setConfirm] = useState(null); // "discard" | "delete" | null

  const app = isNew ? null : detail.data;

  // Mirror the freshest detail into the table row behind the drawer (e.g. interview_count).
  useEffect(() => {
    if (detail.data) patchListRows(qc, detail.data);
  }, [detail.data, qc]);
  const onFormChange = useCallback((s) => setForm(s), []);

  const reset = () => {
    setErrors({});
    setMessage(null);
    setSavedAt(null);
    setConfirm(null);
    setForm({ values: null, dirty: false });
  };

  const requestClose = () => {
    if (form.dirty) setConfirm("discard");
    else {
      reset();
      onClose();
    }
  };

  async function submit(values) {
    const clientErrors = validate(values);
    setErrors(clientErrors);
    setMessage(null);
    if (Object.keys(clientErrors).length) return;

    try {
      const payload = toPayload(values);
      if (isNew) {
        const created = await create.mutateAsync(payload);
        reset();
        setSavedAt(Date.now());
        onCreated(created.id); // drawer switches to edit mode so interviews can be logged right away
      } else {
        await update.mutateAsync({ id: app.id, patch: payload });
        setVersion((v) => v + 1);
        setSavedAt(Date.now());
      }
    } catch (err) {
      const { message: msg, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setMessage(msg);
    }
  }

  async function doDelete() {
    try {
      await remove.mutateAsync(app.id);
      reset();
      onClose();
    } catch (err) {
      setConfirm(null);
      setMessage(parseApiError(err).message);
    }
  }

  const saving = create.isPending || update.isPending;
  const notFound = !isNew && detail.isError && detail.error?.response?.status === 404;

  return (
    <>
      <Drawer
        open={open}
        onClose={requestClose}
        title={isNew ? "New application" : app ? app.company_name : "Application"}
        subtitle={isNew ? "Track a role you're interested in." : app?.role_title}
        actions={app && <StatusPill status={app.status} />}
        footer={
          !notFound && (isNew || app) ? (
            <>
              {app && (
                <Button variant="ghost" size="sm" className="text-danger hover:bg-danger-soft hover:text-danger" onClick={() => setConfirm("delete")}>
                  <Trash2 className="size-3.5" /> Delete
                </Button>
              )}
              <div className="ml-auto flex items-center gap-3">
                {savedAt && !form.dirty && (
                  <span className="inline-flex items-center gap-1 text-xs text-success" role="status">
                    <Check className="size-3.5" /> Saved
                  </span>
                )}
                {app && form.dirty && <span className="text-xs text-ink-subtle">Unsaved changes</span>}
                <Button variant="secondary" onClick={requestClose}>
                  {isNew || form.dirty ? "Cancel" : "Close"}
                </Button>
                <Button type="submit" form={FORM_ID} loading={saving} disabled={!isNew && !form.dirty}>
                  {isNew ? "Create application" : "Save changes"}
                </Button>
              </div>
            </>
          ) : null
        }
      >
        {notFound ? (
          <div className="p-6">
            <Alert>This application no longer exists — it may have been deleted.</Alert>
          </div>
        ) : !isNew && !app ? (
          <div className="grid place-items-center py-24 text-ink-faint">
            {detail.isError ? <Alert>{parseApiError(detail.error).message}</Alert> : <Spinner />}
          </div>
        ) : (
          <div className="space-y-8 px-6 py-6">
            {message && <Alert>{message}</Alert>}
            <ApplicationForm
              key={`${editId ?? "new"}-${version}`}
              id={FORM_ID}
              initial={app}
              errors={errors}
              onChange={onFormChange}
              onSubmit={submit}
              autoFocus={isNew}
            />
            {app && (
              <>
                <div className="border-t border-line" />
                <InterviewStages application={app} />
                <p className="num text-xs text-ink-faint">
                  Created {formatRelative(app.created_at)} · updated {formatRelative(app.updated_at)}
                </p>
              </>
            )}
          </div>
        )}
      </Drawer>

      <Modal
        open={confirm === "discard"}
        onClose={() => setConfirm(null)}
        title="Discard unsaved changes?"
        description="Your edits to this application will be lost."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>Keep editing</Button>
            <Button
              variant="danger"
              onClick={() => {
                reset();
                onClose();
              }}
            >
              Discard
            </Button>
          </>
        }
      />

      <Modal
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        title="Delete this application?"
        description={app ? `${app.role_title} at ${app.company_name}, including its interview stages.` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button variant="danger" loading={remove.isPending} onClick={doDelete}>Delete</Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">This can't be undone.</p>
      </Modal>
    </>
  );
}

import { clsx } from "clsx";
import { CalendarClock, Pencil, Plus, Trash2, User } from "lucide-react";
import { useState } from "react";

import { parseApiError } from "@/api/errors";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { useInterviewMutations, useUpdateApplication } from "@/hooks/useApplicationsQuery";
import { formatDateTime, formatRelative, fromDateTimeLocal, toDateTimeLocal } from "@/lib/format";

const STAGE_SUGGESTIONS = ["Recruiter screen", "Technical screen", "Take-home", "Onsite", "Final round"];

function StageForm({ initial, applicationStatus, onCancel, onSave, saving, error, fieldErrors = {} }) {
  const [v, setV] = useState({
    stage_name: initial?.stage_name ?? "",
    scheduled_at: toDateTimeLocal(initial?.scheduled_at),
    interviewer: initial?.interviewer ?? "",
    feedback: initial?.feedback ?? "",
  });
  // Logging a first interview usually means the pipeline moved: offer to update status.
  const canPromote = !initial && ["SAVED", "APPLIED"].includes(applicationStatus);
  const [promote, setPromote] = useState(canPromote);
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSave(
          {
            stage_name: v.stage_name.trim(),
            scheduled_at: fromDateTimeLocal(v.scheduled_at),
            interviewer: v.interviewer.trim(),
            feedback: v.feedback.trim(),
          },
          { promote: canPromote && promote },
        );
      }}
      className="space-y-4 rounded-[var(--radius-card)] border border-line bg-canvas p-4"
    >
      {error && <Alert>{error}</Alert>}
      <Field label="Stage" required error={fieldErrors.stage_name}>
        {(p) => <Input {...p} autoFocus value={v.stage_name} onChange={set("stage_name")} placeholder="e.g. Technical screen" />}
      </Field>
      {!initial && (
        <div className="-mt-2 flex flex-wrap gap-1.5">
          {STAGE_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setV((x) => ({ ...x, stage_name: s }))}
              className={clsx(
                "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                v.stage_name === s ? "border-primary-ring bg-primary-soft text-primary" : "border-line bg-surface text-ink-muted hover:border-line-strong",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="When" error={fieldErrors.scheduled_at}>
          {(p) => <Input {...p} type="datetime-local" className="num" value={v.scheduled_at} onChange={set("scheduled_at")} />}
        </Field>
        <Field label="Interviewer" error={fieldErrors.interviewer}>
          {(p) => <Input {...p} value={v.interviewer} onChange={set("interviewer")} placeholder="Name, title" />}
        </Field>
      </div>
      <Field label="Feedback & notes" error={fieldErrors.feedback}>
        {(p) => <Textarea {...p} rows={3} value={v.feedback} onChange={set("feedback")} placeholder="What went well, what to prep next…" />}
      </Field>
      {canPromote && (
        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <input type="checkbox" className="size-4 accent-primary" checked={promote} onChange={(e) => setPromote(e.target.checked)} />
          Also move this application to <strong className="font-medium text-ink">Interview</strong>
        </label>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" loading={saving} disabled={!v.stage_name.trim()}>
          {initial ? "Save stage" : "Add stage"}
        </Button>
      </div>
    </form>
  );
}

function StageItem({ stage, onEdit, onDelete, deleting }) {
  const [confirming, setConfirming] = useState(false);
  const upcoming = stage.scheduled_at && new Date(stage.scheduled_at) > new Date();
  return (
    <li className="group relative pb-5 pl-6 last:pb-0">
      {/* timeline rail */}
      <span aria-hidden className="absolute top-2 bottom-0 left-[5px] w-px bg-line group-last:hidden" />
      <span
        aria-hidden
        className={clsx(
          "absolute top-1.5 left-0 size-[11px] rounded-full border-2 bg-surface",
          upcoming ? "border-primary" : "border-line-strong",
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{stage.stage_name}</span>
            {upcoming && (
              <span className="rounded-full bg-primary-soft px-2 py-px text-[0.6875rem] font-medium text-primary">Upcoming</span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[0.8125rem] text-ink-subtle">
            {stage.scheduled_at ? (
              <span className="num inline-flex items-center gap-1" title={formatRelative(stage.scheduled_at)}>
                <CalendarClock className="size-3.5" />
                {formatDateTime(stage.scheduled_at)}
              </span>
            ) : (
              <span>Not scheduled</span>
            )}
            {stage.interviewer && (
              <span className="inline-flex items-center gap-1">
                <User className="size-3.5" />
                {stage.interviewer}
              </span>
            )}
          </div>
          {stage.feedback && <p className="mt-1.5 text-sm whitespace-pre-line text-ink-muted">{stage.feedback}</p>}
        </div>
        {confirming ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="text-xs text-ink-subtle">Delete?</span>
            <Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>No</Button>
            <Button size="sm" variant="danger" loading={deleting} onClick={onDelete}>Delete</Button>
          </div>
        ) : (
          <div className="flex shrink-0 gap-0.5 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <button type="button" onClick={onEdit} className="rounded-md p-1.5 text-ink-faint hover:bg-surface-muted hover:text-ink" aria-label={`Edit ${stage.stage_name}`}>
              <Pencil className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="rounded-md p-1.5 text-ink-faint hover:bg-danger-soft hover:text-danger"
              aria-label={`Delete ${stage.stage_name}`}
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

/** Interview log for one application, edited in place inside the drawer. */
export function InterviewStages({ application }) {
  const [mode, setMode] = useState(null); // null | "new" | <stage id>
  const [error, setError] = useState(null);
  const { create, update, remove } = useInterviewMutations(application.id);
  const updateApp = useUpdateApplication();

  const stages = application.interviews ?? [];

  async function save(data, { promote }) {
    setError(null);
    try {
      if (mode === "new") {
        await create.mutateAsync(data);
        if (promote) await updateApp.mutateAsync({ id: application.id, patch: { status: "INTERVIEW" } });
      } else {
        await update.mutateAsync({ id: mode, patch: data });
      }
      setMode(null);
    } catch (err) {
      setError(parseApiError(err));
    }
  }

  async function onDelete(stage) {
    setError(null);
    try {
      await remove.mutateAsync(stage.id);
    } catch (err) {
      setError(parseApiError(err));
    }
  }

  return (
    <section aria-labelledby="stages-heading">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 id="stages-heading" className="text-[0.9375rem] font-semibold">Interview stages</h3>
          <p className="text-sm text-ink-subtle">Log each round and how it went.</p>
        </div>
        {mode === null && (
          <Button size="sm" variant="secondary" onClick={() => setMode("new")}>
            <Plus className="size-3.5" /> Log stage
          </Button>
        )}
      </div>

      {error && mode === null && <Alert className="mb-4">{error.message}</Alert>}

      {mode === "new" && (
        <div className="mb-5">
          <StageForm
            applicationStatus={application.status}
            onCancel={() => (setMode(null), setError(null))}
            onSave={save}
            saving={create.isPending || updateApp.isPending}
            error={error?.message}
            fieldErrors={error?.fieldErrors}
          />
        </div>
      )}

      {stages.length === 0 && mode !== "new" ? (
        <p className="rounded-[var(--radius-card)] border border-dashed border-line px-4 py-6 text-center text-sm text-ink-subtle">
          No interviews logged yet.
        </p>
      ) : (
        <ol>
          {stages.map((s) =>
            mode === s.id ? (
              <li key={s.id} className="pb-5">
                <StageForm
                  initial={s}
                  onCancel={() => (setMode(null), setError(null))}
                  onSave={save}
                  saving={update.isPending}
                  error={error?.message}
                  fieldErrors={error?.fieldErrors}
                />
              </li>
            ) : (
              <StageItem
                key={s.id}
                stage={s}
                onEdit={() => (setMode(s.id), setError(null))}
                onDelete={() => onDelete(s)}
                deleting={remove.isPending && remove.variables === s.id}
              />
            ),
          )}
        </ol>
      )}
    </section>
  );
}

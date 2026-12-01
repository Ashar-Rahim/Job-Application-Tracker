import { useEffect, useMemo, useState } from "react";

import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { todayISO } from "@/lib/format";

import { FIELDS, rebase, toFormValues } from "./formModel";
import { APPLICATION_STATUSES, CURRENCIES, WORK_MODES } from "./options";

/**
 * Controlled application form. The parent owns submission; this reports the
 * current values + dirty state upward and renders field errors it's given.
 */
export function ApplicationForm({ id, initial, errors = {}, onChange, onSubmit, autoFocus }) {
  const start = useMemo(() => toFormValues(initial), [initial]);
  const [values, setValues] = useState(start);
  const [base, setBase] = useState(start);

  // The record changed underneath us (e.g. logging an interview moved status to
  // INTERVIEW). Adopt server values for untouched fields, keep the user's edits.
  // Done during render (not in an effect) so a stale value never flashes.
  if (start !== base) {
    setBase(start);
    setValues((v) => rebase(v, base, start));
  }

  const dirty = FIELDS.some((k) => values[k] !== start[k]);
  useEffect(() => onChange?.({ values, dirty }), [values, dirty, onChange]);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const err = (k) => errors[k];

  return (
    <form
      id={id}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(values);
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Company" required error={err("company_name")}>
          {(p) => <Input {...p} autoFocus={autoFocus} value={values.company_name} onChange={set("company_name")} placeholder="Acme Inc." />}
        </Field>
        <Field label="Role" required error={err("role_title")}>
          {(p) => <Input {...p} value={values.role_title} onChange={set("role_title")} placeholder="Backend Engineer" />}
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Status" error={err("status")}>
          {(p) => <Select {...p} options={APPLICATION_STATUSES} value={values.status} onChange={set("status")} />}
        </Field>
        <Field
          label="Applied on"
          error={err("applied_date")}
          hint={values.status !== "SAVED" && !values.applied_date ? "Defaults to today when saved." : undefined}
        >
          {(p) => <Input {...p} type="date" max={todayISO()} className="num" value={values.applied_date} onChange={set("applied_date")} />}
        </Field>
      </div>

      <Field label="Job posting URL" error={err("job_url")}>
        {(p) => <Input {...p} type="url" inputMode="url" value={values.job_url} onChange={set("job_url")} placeholder="https://…" />}
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Location" error={err("location")}>
          {(p) => <Input {...p} value={values.location} onChange={set("location")} placeholder="City or region" />}
        </Field>
        <Field label="Work mode" error={err("work_mode")}>
          {(p) => <Select {...p} options={WORK_MODES} placeholder="Not specified" value={values.work_mode} onChange={set("work_mode")} />}
        </Field>
      </div>

      <fieldset>
        <legend className="mb-1.5 block text-[0.8125rem] font-medium text-ink">Salary range</legend>
        <div className="grid grid-cols-[1fr_1fr_6rem] gap-3">
          <Field error={err("salary_min")}>
            {(p) => (
              <Input {...p} aria-label="Minimum salary" inputMode="numeric" className="num" placeholder="Min" value={values.salary_min} onChange={set("salary_min")} />
            )}
          </Field>
          <Field error={err("salary_max")}>
            {(p) => (
              <Input {...p} aria-label="Maximum salary" inputMode="numeric" className="num" placeholder="Max" value={values.salary_max} onChange={set("salary_max")} />
            )}
          </Field>
          <Field error={err("currency")}>
            {(p) => <Select {...p} aria-label="Currency" options={CURRENCIES} value={values.currency} onChange={set("currency")} />}
          </Field>
        </div>
      </fieldset>

      <Field label="Notes" error={err("notes")}>
        {(p) => (
          <Textarea {...p} rows={4} value={values.notes} onChange={set("notes")} placeholder="Referral, recruiter contact, next steps…" />
        )}
      </Field>
    </form>
  );
}

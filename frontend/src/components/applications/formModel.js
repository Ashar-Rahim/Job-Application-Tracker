/** Pure helpers for the application form: API <-> form values, and client-side validation. */
import { todayISO } from "@/lib/format";

const EMPTY = {
  company_name: "",
  role_title: "",
  job_url: "",
  location: "",
  work_mode: "",
  status: "SAVED",
  salary_min: "",
  salary_max: "",
  currency: "USD",
  applied_date: "",
  notes: "",
};

export const FIELDS = Object.keys(EMPTY);

/** API record -> form strings. */
export function toFormValues(app) {
  if (!app) return { ...EMPTY };
  return Object.fromEntries(FIELDS.map((k) => [k, app[k] ?? EMPTY[k]]).map(([k, v]) => [k, v === null ? "" : String(v)]));
}

/** Form strings -> API payload (numbers/nulls where the API expects them). */
export function toPayload(values) {
  const num = (v) => (v === "" ? null : Number(String(v).replace(/[,\s]/g, "")));
  return {
    ...values,
    company_name: values.company_name.trim(),
    role_title: values.role_title.trim(),
    job_url: values.job_url.trim(),
    location: values.location.trim(),
    salary_min: num(values.salary_min),
    salary_max: num(values.salary_max),
    applied_date: values.applied_date || null,
  };
}

/** Client-side checks that mirror the API, so most errors show before a round-trip. */
export function validate(values) {
  const errors = {};
  if (!values.company_name.trim()) errors.company_name = "Company is required.";
  if (!values.role_title.trim()) errors.role_title = "Role is required.";
  const { salary_min: lo, salary_max: hi } = toPayload(values);
  if (lo != null && (Number.isNaN(lo) || lo < 0)) errors.salary_min = "Enter a positive number.";
  if (hi != null && (Number.isNaN(hi) || hi < 0)) errors.salary_max = "Enter a positive number.";
  if (lo != null && hi != null && !errors.salary_min && !errors.salary_max && lo > hi)
    errors.salary_max = "Must be greater than or equal to the minimum.";
  if (values.applied_date && values.applied_date > todayISO()) errors.applied_date = "Can't be in the future.";
  if (values.job_url && !/^https?:\/\//i.test(values.job_url.trim())) errors.job_url = "Start with http:// or https://";
  return errors;
}

/**
 * Three-way merge for when the saved record changes while the form is open:
 * fields the user hasn't touched (still equal to the old base) take the new
 * server value; fields they edited keep their edit.
 */
export function rebase(values, oldBase, newBase) {
  return Object.fromEntries(FIELDS.map((k) => [k, values[k] === oldBase[k] ? newBase[k] : values[k]]));
}

import { APPLICATION_STATUSES, WORK_MODES } from "@/lib/constants";

export { APPLICATION_STATUSES, WORK_MODES };

export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "PKR", "AED", "SGD", "JPY", "CHF"].map((c) => ({
  value: c,
  label: c,
}));

/** Sort menu (mobile + toolbar). Column headers toggle the same `ordering` values. */
export const SORT_OPTIONS = [
  { value: "-updated_at", label: "Recently updated" },
  { value: "-applied_date", label: "Applied · newest" },
  { value: "applied_date", label: "Applied · oldest" },
  { value: "company_name", label: "Company · A–Z" },
  { value: "-company_name", label: "Company · Z–A" },
  { value: "-salary_max", label: "Salary · highest" },
  { value: "salary_max", label: "Salary · lowest" },
];

export const sortLabel = (ordering) => SORT_OPTIONS.find((o) => o.value === ordering)?.label ?? "Custom";

import { describe, expect, it, vi } from "vitest";

import { rebase, toFormValues, toPayload, validate } from "./formModel";

const base = { ...toFormValues(null), company_name: "Acme", role_title: "Engineer" };

describe("formModel", () => {
  it("round-trips an API record into strings and back", () => {
    const app = { company_name: "Acme", role_title: "SWE", salary_min: 100000, salary_max: null, applied_date: null, work_mode: "REMOTE" };
    const v = toFormValues(app);
    expect(v.salary_min).toBe("100000");
    expect(v.salary_max).toBe("");
    expect(v.applied_date).toBe("");
    const p = toPayload(v);
    expect(p.salary_min).toBe(100000);
    expect(p.salary_max).toBeNull();
    expect(p.applied_date).toBeNull();
  });

  it("parses salaries typed with separators and trims text", () => {
    const p = toPayload({ ...base, company_name: "  Acme ", salary_min: "120,000", salary_max: "150 000" });
    expect(p).toMatchObject({ company_name: "Acme", salary_min: 120000, salary_max: 150000 });
  });

  it("requires company and role", () => {
    expect(validate({ ...base, company_name: " ", role_title: "" })).toMatchObject({
      company_name: expect.any(String),
      role_title: expect.any(String),
    });
  });

  it("checks salary range and numbers", () => {
    expect(validate({ ...base, salary_min: "200", salary_max: "100" })).toHaveProperty("salary_max");
    expect(validate({ ...base, salary_min: "abc" })).toHaveProperty("salary_min");
    expect(validate({ ...base, salary_min: "100", salary_max: "200" })).toEqual({});
  });

  it("rejects future applied dates and non-http URLs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00"));
    expect(validate({ ...base, applied_date: "2026-06-16" })).toHaveProperty("applied_date");
    expect(validate({ ...base, applied_date: "2026-06-15" })).toEqual({});
    vi.useRealTimers();
    expect(validate({ ...base, job_url: "javascript:alert(1)" })).toHaveProperty("job_url");
    expect(validate({ ...base, job_url: "https://jobs.example.com/1" })).toEqual({});
  });
});

describe("rebase", () => {
  it("adopts external changes for untouched fields and keeps user edits", () => {
    const oldBase = { ...base, status: "APPLIED", notes: "" };
    const edited = { ...oldBase, notes: "my edit" };
    const newBase = { ...oldBase, status: "INTERVIEW", notes: "" };
    const merged = rebase(edited, oldBase, newBase);
    expect(merged.status).toBe("INTERVIEW"); // external change adopted
    expect(merged.notes).toBe("my edit"); // user edit kept
  });

  it("is a no-op reset when nothing was edited", () => {
    const oldBase = { ...base, status: "APPLIED" };
    const newBase = { ...base, status: "OFFER" };
    expect(rebase(oldBase, oldBase, newBase)).toEqual(newBase);
  });
});

import { describe, expect, it } from "vitest";

import { lintBullet, lintBullets } from "./bulletLint";

describe("lintBullet", () => {
  it("passes a strong, quantified bullet", () => {
    const r = lintBullet("Reduced p95 API latency by 43% by redesigning PostgreSQL indexes and caching");
    expect(r).toMatchObject({ verb: true, metric: true, weak: null, length: "ok", ok: true });
  });

  it("flags duty phrasing, missing metric and short length", () => {
    const r = lintBullet("Responsible for fixing bugs");
    expect(r).toMatchObject({ verb: false, metric: false, weak: "responsible for", length: "short", ok: false });
  });

  it("recognises the metric shapes the backend counts", () => {
    for (const s of ["grew revenue 3x", "saved $350k", "cut costs 12%", "served 40k users", "handled 1.2M req", "led 10+ engineers", "onboarded 25 customers"]) {
      expect(lintBullet(s).metric, s).toBe(true);
    }
    expect(lintBullet("improved the system for the team").metric).toBe(false);
  });

  it("flags overly long bullets", () => {
    expect(lintBullet(`Built ${"very ".repeat(40)}long things`).length).toBe("long");
  });

  it("aggregates and ignores blanks", () => {
    const agg = lintBullets(["Shipped 3 features in 2 weeks for 40k users across teams", "", "worked on stuff"]);
    expect(agg).toEqual({ total: 2, withVerb: 1, withMetric: 1, weak: 1, goodLength: 1 });
  });
});

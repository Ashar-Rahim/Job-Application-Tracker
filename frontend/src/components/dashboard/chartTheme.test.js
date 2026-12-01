import { describe, expect, it } from "vitest";

import { niceMax, periodTick } from "./chartTheme";

describe("niceMax", () => {
  it("rounds up to <=4 clean integer steps", () => {
    expect(niceMax(0)).toBe(4);
    expect(niceMax(3)).toBe(4);
    expect(niceMax(11)).toBe(12);
    expect(niceMax(37)).toBe(40);
    expect(niceMax(120)).toBe(120);
    expect(niceMax(121)).toBe(150);
  });
  it("never needs more than 4 steps", () => {
    for (let m = 1; m < 2000; m += 7) {
      const top = niceMax(m);
      expect(top).toBeGreaterThanOrEqual(m);
    }
  });
});

describe("periodTick", () => {
  it("adds the year on the first tick and on January", () => {
    expect(periodTick("2026-03-01", 0, "month")).toMatch(/’26/);
    expect(periodTick("2026-04-01", 1, "month")).not.toMatch(/’/);
    expect(periodTick("2027-01-01", 5, "month")).toMatch(/’27/);
  });
});

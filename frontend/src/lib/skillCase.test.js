import { describe, expect, it } from "vitest";

import { canonicalSkill } from "./skillCase";

describe("canonicalSkill", () => {
  it("uses known casing and title-cases the rest", () => {
    expect(canonicalSkill("sql")).toBe("SQL");
    expect(canonicalSkill("golang")).toBe("Go");
    expect(canonicalSkill("node.js")).toBe("Node.js");
    expect(canonicalSkill("design systems")).toBe("Design Systems");
  });
});

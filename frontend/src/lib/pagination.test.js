import { describe, expect, it } from "vitest";

import { pageWindow } from "./pagination";

describe("pageWindow", () => {
  it("shows all pages when few", () => expect(pageWindow(2, 3)).toEqual([1, 2, 3]));
  it("collapses gaps", () => expect(pageWindow(6, 20)).toEqual([1, "gap-5", 5, 6, 7, "gap-20", 20]));
  it("handles edges", () => {
    expect(pageWindow(1, 10)).toEqual([1, 2, "gap-10", 10]);
    expect(pageWindow(10, 10)).toEqual([1, "gap-9", 9, 10]);
    expect(pageWindow(1, 1)).toEqual([1]);
  });
});

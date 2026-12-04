/**
 * list-height.test.ts
 *
 * What it does: examples of how tall a list's frame is made: from where it starts to the bottom of the screen, never below about seven rows.
 * Who calls it: npm test. Depends on: list-height.ts.
 */

import { describe, expect, it } from "vitest";
import { fitLists, frameHeight } from "./list-height";

describe("the height of a list's frame", () => {
  it("runs from where the list starts to the bottom of the screen", () => {
    expect(frameHeight(420, 900)).toBe(460);
  });
  it("is never less than about seven rows, even when the list starts low", () => {
    expect(frameHeight(800, 900)).toBe(300);
  });
  it("does nothing where there is no page", () => {
    expect(() => fitLists()).not.toThrow();
  });
});

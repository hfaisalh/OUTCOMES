/**
 * toast.test.ts
 *
 * What it does: tests the choice of when a toast is shown (DECISIONS 364): only a new message, never an empty one, and a refusal is told apart from a plain message.
 * Who calls it: vitest. Depends on: toast.ts.
 */
import { describe, expect, it } from "vitest";
import { isRefusal, wantsToast } from "./toast";

describe("when a toast is shown", () => {
  it("shows a new message, not an empty one and not the same one again", () => {
    expect(wantsToast("", "Saved.")).toBe(true);
    expect(wantsToast("Saved.", "Saved.")).toBe(false);
    expect(wantsToast("Saved.", "3 gifts assigned.")).toBe(true);
    expect(wantsToast("Saved.", "   ")).toBe(false);
  });
  it("knows a refusal, which keeps its colour and stays longer", () => {
    expect(isRefusal("Not done: the address is not valid.")).toBe(true);
    expect(isRefusal("Could not read the file.")).toBe(true);
    expect(isRefusal("3 gifts assigned.")).toBe(false);
  });
});

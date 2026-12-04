/**
 * checks.test.ts
 *
 * What it does: examples of the testing checklist's rules (DECISIONS 510): a mark belongs to the check as it was worded, a changed check asks again, a problem needs words, and the list itself is well formed.
 * Who calls it: vitest. Depends on: checks.ts and the whole list in all-checks.ts.
 */

import { describe, expect, it } from "vitest";
import { ALL_CHECKS, GROUPS } from "./all-checks";
import { applyTestingAction, keepKnown, problemsText, progressOf, stampOf, stateOf, type Check, type Marks } from "./checks";

const AT = "2026-12-04T10:00:00Z";
const check: Check = { id: "t-1", title: "Sample check", steps: "Press the button.", see: "It works." };
const mark = (marks: Marks, body: Record<string, unknown>, all: Check[] = [check]): Marks => { const r = applyTestingAction(marks, all, body, "Sample Tester", AT); if (!r || "error" in r) throw new Error(r ? r.error : "not handled"); return r.value; };

describe("marking a check", () => {
  it("starts as to check, and is marked Works with who and when", () => {
    expect(stateOf(check, {})).toBe("todo");
    const marks = mark({}, { action: "qa-mark", id: "t-1", result: "works" });
    expect(stateOf(check, marks)).toBe("works");
    expect(marks["t-1"]).toMatchObject({ result: "works", by: "Sample Tester", at: AT });
  });
  it("needs a few words for a problem, and they can be copied out", () => {
    expect(applyTestingAction({}, [check], { action: "qa-mark", id: "t-1", result: "problem" }, "x", AT)).toEqual({ error: "Say what went wrong, in a few words, so it can be put right." });
    const marks = mark({}, { action: "qa-mark", id: "t-1", result: "problem", note: "Nothing happened" });
    expect(stateOf(check, marks)).toBe("problem");
    expect(problemsText([{ id: "g", name: "Group", about: "", checks: [check] }], marks)).toContain("Group: Sample check (t-1)\n  Nothing happened");
  });
  it("can be cleared, and refuses a check that does not exist", () => {
    const marks = mark({}, { action: "qa-mark", id: "t-1", result: "works" });
    expect(mark(marks, { action: "qa-unmark", id: "t-1" })).toEqual({});
    expect(applyTestingAction({}, [check], { action: "qa-mark", id: "nope", result: "works" }, "x", AT)).toHaveProperty("error");
    expect(applyTestingAction({}, [check], { action: "ben-add" }, "x", AT)).toBeNull();
  });
});

describe("a check that changed asks to be checked again", () => {
  const marks = mark({}, { action: "qa-mark", id: "t-1", result: "works" });
  it("when its words change", () => {
    expect(stateOf({ ...check, see: "It works, and says so." }, marks)).toBe("again");
  });
  it("when its revision is raised, although the words are the same", () => {
    expect(stateOf({ ...check, rev: 1 }, marks)).toBe("again");
    expect(stampOf({ ...check, rev: 1 })).not.toBe(stampOf(check));
  });
  it("but not when only its date or what it needs changes", () => {
    expect(stateOf({ ...check, since: "05/12/26", needs: "t-0" }, marks)).toBe("works");
  });
  it("counts each state, and drops marks of checks that are gone", () => {
    const two: Check[] = [check, { ...check, id: "t-2" }, { ...check, id: "t-3", rev: 2 }];
    const all = mark(mark(marks, { action: "qa-mark", id: "t-3", result: "works" }, two), { action: "qa-mark", id: "t-2", result: "problem", note: "x" }, two);
    expect(progressOf([check, two[1]!, { ...two[2]!, rev: 3 }], all)).toEqual({ total: 3, works: 1, problem: 1, again: 1, todo: 0 });
    expect(Object.keys(keepKnown(all, [check]))).toEqual(["t-1"]);
  });
});

describe("the checklist itself", () => {
  it("gives every check its own id, a title, what to do and what to see", () => {
    expect(new Set(ALL_CHECKS.map((c) => c.id)).size).toBe(ALL_CHECKS.length);
    for (const c of ALL_CHECKS) expect([c.id, c.title.length > 3, c.steps.length > 10, c.see.length > 10]).toEqual([c.id, true, true, true]);
  });
  it("only names a check to do first that exists and comes earlier, so the order can be followed from the top", () => {
    const at = new Map(ALL_CHECKS.map((c, i) => [c.id, i]));
    for (const c of ALL_CHECKS) if (c.needs) expect([c.id, (at.get(c.needs) ?? Infinity) < at.get(c.id)!]).toEqual([c.id, true]);
  });
  it("numbers its groups in order and never uses the em dash", () => {
    expect(GROUPS.map((g) => Number(g.name.split(".")[0]))).toEqual(GROUPS.map((_, i) => i + 1));
    expect(JSON.stringify(GROUPS)).not.toContain("—");
  });
});

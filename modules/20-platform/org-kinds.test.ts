/**
 * org-kinds.test.ts
 *
 * What it does: shows the three states of an organisation and the moves allowed between them (DECISIONS 469).
 * Who calls it: vitest. Depends on: org-kinds.ts.
 */
import { describe, expect, it } from "vitest";
import { kindLabel, kindMove, kindOf, sendsOut } from "./org-kinds";

describe("a sandbox", () => {
  it("never becomes a Stage or a Live organisation", () => {
    expect(kindMove("test", "stage")).not.toBe("");
    expect(kindMove("test", "production", true)).not.toBe("");
  });
  it("may send, as before: its donors are invented, and a CRM's sandbox is tried from it", () => expect(sendsOut("test")).toBe(true));
});

describe("a Stage", () => {
  it("goes live only by the deliberate step", () => {
    expect(kindMove("stage", "production")).toContain("Make this stage live");
    expect(kindMove("stage", "production", true)).toBe("");
  });
  it("sends nothing out, and is never turned into a sandbox", () => {
    expect(sendsOut("stage")).toBe(false);
    expect(kindMove("stage", "test")).not.toBe("");
  });
});

describe("a Live organisation", () => {
  it("sends out, may go back to Stage, and is never turned into a sandbox", () => {
    expect(sendsOut("production")).toBe(true);
    expect(sendsOut(undefined)).toBe(true); // saved before states existed
    expect(kindMove("production", "stage")).toBe("");
    expect(kindMove("production", "test")).not.toBe("");
  });
});

describe("words", () => {
  it("reads what was asked for safely, and names each state", () => {
    expect([kindOf("stage"), kindOf("test"), kindOf("anything else")]).toEqual(["stage", "test", "production"]);
    expect([kindLabel("test"), kindLabel("stage"), kindLabel("production"), kindLabel(undefined)]).toEqual(["Sandbox", "Stage", "Live", "Live"]);
  });
});

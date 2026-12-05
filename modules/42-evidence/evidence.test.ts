/**
 * evidence.test.ts
 *
 * What it does: shows by example how the evidence checklist of a project behaves (DECISIONS 534).
 * Who calls it: `npx vitest run modules/42-evidence`. Depends on: evidence.ts.
 */

import { describe, expect, it } from "vitest";
import { EVIDENCE_SET, evidenceOf, setEvidence, stateOf, type Evidence } from "./evidence.js";

const P = new Set(["winter"]);
const set = (e: Evidence, kind: string, state: string): Evidence => { const r = setEvidence(e, { projectId: "winter", kind, state }, "Sample Officer", "2027-02-20T09:00:00.000Z", P); if ("error" in r) throw new Error(r.error); return r.value; };

describe("the evidence checklist of a project", () => {
  it("is the same seven things for every project, all owed at the start", () => {
    expect(EVIDENCE_SET.map((x) => x.label)).toEqual(["Photos", "Videos", "Bills", "Proposal", "Budget", "Report", "Handover letter"]);
    expect(evidenceOf({}, "winter")).toMatchObject({ in: [], owed: EVIDENCE_SET.map((x) => x.label), words: "0 of 7 in, 7 owed" });
  });
  it("marks a thing in or not needed, with who said so, and can put it back to owed", () => {
    let e = set(set({}, "photos", "in"), "handover", "na");
    expect(e["winter"]!.photos).toEqual({ state: "in", by: "Sample Officer", at: "2027-02-20T09:00:00.000Z" });
    expect(evidenceOf(e, "winter").words).toBe("1 of 6 in, 5 owed"); // what is not needed is not counted
    e = set(e, "photos", "owed");
    expect(stateOf(e, "winter", "photos")).toBe("owed");
    expect(e["winter"]!.photos).toBeUndefined();
  });
  it("says so when everything needed is in", () => {
    let e: Evidence = {};
    for (const x of EVIDENCE_SET) e = set(e, x.id, x.id === "videos" ? "na" : "in");
    expect(evidenceOf(e, "winter")).toMatchObject({ owed: [], na: ["Videos"], words: "All 6 in" });
  });
  it("refuses a project, a thing or a state it does not know", () => {
    expect(setEvidence({}, { projectId: "nowhere", kind: "photos", state: "in" }, "x", "y", P)).toEqual({ error: "That project was not found." });
    expect(setEvidence({}, { projectId: "winter", kind: "passport", state: "in" }, "x", "y", P)).toEqual({ error: "That is not on the evidence list." });
    expect(setEvidence({}, { projectId: "winter", kind: "photos", state: "lost" }, "x", "y", P)).toEqual({ error: "Say whether it is in, owed or not needed." });
  });
});

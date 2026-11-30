/**
 * end-reasons.test.ts
 *
 * What it does: tests that an allocation ends when the gift's partner no longer runs the child's place (DECISIONS 373), on invented data.
 * Who calls it: vitest. Depends on: end-reasons.ts.
 */
import { describe, expect, it } from "vitest";
import { whyEnded } from "./end-reasons";

const call = (assignedTo: string) => whyEnded(
  { live: new Set(["G1"]), parkedBy: {}, assignments: [{ key: "G1", partnerId: assignedTo }], giftProjects: [{ id: "p", partnerIds: ["a", "b"], clusters: [{ id: "c", parentId: "", partnerId: "a" }] }] } as never,
  { key: "G1", enrolmentId: "E1" } as never,
  new Set(["G1"]),
  new Map([["E1", { id: "E1", beneficiaryId: "B1", giftProjectId: "p", clusterId: "c", status: "active" } as never]]),
  new Map([["B1", { id: "B1", kind: "person", status: "active", eligibility: "ready", partnerId: "b" } as never]]),
);

describe("ending an allocation when the partner changes", () => {
  it("keeps it while the gift's partner runs the place", () => expect(call("a")).toBeUndefined());
  it("ends it when the gift is with another partner", () => expect(call("b")).toBe("partner-changed"));
});

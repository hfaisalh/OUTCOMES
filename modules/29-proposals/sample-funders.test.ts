/**
 * sample-funders.test.ts
 *
 * What it does: checks the sandbox's funder scenarios (DECISIONS 415): four proposals at four stages, released work orders that count as sample gifts, and removal that keeps real funders and proposals.
 * Who calls it: npm test. Depends on: sample-funders.ts and status.ts. Invented items and partners only.
 */

import { describe, expect, it } from "vitest";
import { applyProposalAction } from "./actions.js";
import { buildSampleProposals, withoutSampleFunders } from "./sample-funders.js";
import { statusOf } from "./status.js";
import { emptyProposals } from "./types.js";

const items = [{ id: "I1", name: "Small Hand Pump" }, { id: "I2", name: "Orphan Sponsorship" }, { id: "I3", name: "Medical Camp" }, { id: "I4", name: "Hifz Day Student" }];
const built = () => { const r = buildSampleProposals(emptyProposals(), { items, partnerIds: ["SP1", "SP2", "SP3"], today: "2027-03-01", at: "2027-03-01T09:00:00Z" }); if ("error" in r) throw new Error(r.error); return r; };

describe("the sandbox funder scenarios", () => {
  it("makes four proposals at four stages", () => {
    const r = built();
    expect(r.value.records.map((p) => [p.id, statusOf(p)])).toEqual([["SAMPLE-P1", "in-delivery"], ["SAMPLE-P2", "with-funder"], ["SAMPLE-P3", "draft"], ["SAMPLE-P4", "closed"]]);
    expect(r.value.records[0]!.versions.at(-1)!.status).toBe("sent"); // an amendment waiting for the funder
    expect(r.value.records[0]!.quotes.some((q) => q.lineId === "L3" && q.status === "requested")).toBe(true); // a price request not answered yet
    expect(r.value.records[3]!.versions[0]!.decidedBy).toMatch(/\(funder\)$/); // approved by the funder itself
    expect(r.value.funders.map((f) => f.currency)).toEqual(["GBP", "CAD", "USD"]);
    // each has its own CRM price list, and four invented payments wait to be counted (DECISIONS 505)
    expect(r.value.funders.map((f) => f.crmCatalogueId)).toEqual(["SAMPLE-LIST-1", "SAMPLE-LIST-2", "SAMPLE-LIST-3"]);
    expect((r.value.arrivals ?? []).map((a) => a.amount)).toEqual([1470, 500, 2600, 1000]);
  });
  it("releases work orders whose donor is a sample funder, so they are sample gifts", () => {
    const lines = built().releases.flatMap((x) => x.lines);
    expect(lines.map((l) => l.lineId)).toEqual(["SAMPLE-P1-L1-T1", "SAMPLE-P1-L2-T1", "SAMPLE-P4-L1-T1"]);
    expect(lines.every((l) => l.supporterName.startsWith("Sample Supporter"))).toBe(true);
  });
  it("is replaced when loaded again, and removed without touching a real funder", () => {
    const ps = applyProposalAction(emptyProposals(), { action: "prp-funder-add", name: "Real Funder", currency: "GBP" }, { side: "org", name: "x", canApprove: true }, "2027-01-01T00:00:00Z");
    if (!ps || "error" in ps) throw new Error("funder");
    const once = buildSampleProposals(ps.value, { items, partnerIds: ["SP1"], today: "2027-03-01", at: "2027-03-01T09:00:00Z" });
    if ("error" in once) throw new Error(once.error);
    const twice = buildSampleProposals(once.value, { items, partnerIds: ["SP1"], today: "2027-03-01", at: "2027-03-01T09:00:00Z" });
    if ("error" in twice) throw new Error(twice.error);
    expect(twice.value.records).toHaveLength(4);
    expect(withoutSampleFunders(twice.value).funders.map((f) => f.name)).toEqual(["Real Funder"]);
  });
});

/**
 * proposals.test.ts
 *
 * What it does: examples of making a proposal, its funder and catalogue, and changing it only by amendment, with add-only lines (DECISIONS 414).
 * Who calls it: npm test. Depends on: the rules in modules/29-proposals and the invented sample (sample.ts).
 */

import { describe, expect, it } from "vitest";
import { applyProposalAction } from "./actions.js";
import { funderOfPayer } from "./funders.js";
import { agreedValue, lineValue, proposalOf } from "./proposals.js";
import { AT, sampleApproved, sampleDraft, STAFF, step } from "./sample.js";
import { statusOf } from "./status.js";

const P = (ps: ReturnType<typeof sampleDraft>) => proposalOf(ps, "P-0001")!;

describe("funders and their catalogues", () => {
  it("keeps one price list per funder in its own currency", () => {
    const f = sampleDraft().funders[0]!;
    expect(f.currency).toBe("GBP");
    expect(f.catalogue.map((c) => c.price)).toEqual([150, 30, 900]);
  });
  it("will not change the currency once a proposal uses the funder", () => {
    const r = applyProposalAction(sampleDraft(), { action: "prp-funder-edit", funderId: "FND-0001", name: "Sample Foundation", currency: "CAD", contacts: "" }, STAFF, AT);
    expect(r && "error" in r && r.error).toMatch(/currency cannot change/);
  });
  it("knows a payment from one of the funder's contacts is the funder's", () => {
    const ps = step(sampleDraft(), { action: "prp-funder-edit", funderId: "FND-0001", name: "Sample Foundation", currency: "GBP", contacts: "Sample Foundation Finance Ltd" }).value;
    expect(funderOfPayer(ps.funders, "sample foundation finance ltd")).toBe("FND-0001");
    expect(funderOfPayer(ps.funders, "Someone Else")).toBe("");
  });
});

describe("a proposal and its lines", () => {
  it("copies each price from the catalogue, so a later catalogue change never alters it", () => {
    let ps = sampleDraft();
    ps = step(ps, { action: "prp-cat-set", funderId: "FND-0001", itemId: "PUMP", itemName: "Small Pump", price: 175 }).value;
    expect(P(ps).lines[0]!.price).toBe(150);
  });
  it("values a living line as beneficiaries times months times the monthly price", () => {
    expect(lineValue(P(sampleDraft()).lines[1]!)).toBe(10 * 12 * 30);
  });
  it("counts as agreed only what the funder approved", () => {
    expect(agreedValue(P(sampleDraft()))).toBe(0);
    expect(agreedValue(P(sampleApproved()))).toBe(40 * 150 + 10 * 12 * 30);
  });
  it("lets a draft line be taken out, but not an approved one", () => {
    expect(P(step(sampleDraft(), { action: "prp-line-remove", id: "P-0001", lineId: "L2" }).value).lines).toHaveLength(1);
    const r = applyProposalAction(sampleApproved(), { action: "prp-line-remove", id: "P-0001", lineId: "L1" }, STAFF, AT);
    expect(r && "error" in r && r.error).toMatch(/Close it with an amendment/);
  });
});

describe("amendments: add, never edit", () => {
  it("opens amendment 1 for a change after approval, and adds more quantity as a new line", () => {
    const ps = step(sampleApproved(), { action: "prp-line-add", id: "P-0001", itemId: "PUMP", qty: 20, kind: "once" }).value;
    const p = P(ps);
    expect(p.lines.map((l) => [l.id, l.qty, l.version])).toEqual([["L1", 40, 1], ["L2", 10, 1], ["L3", 20, 2]]);
    expect(p.versions[1]).toMatchObject({ n: 2, status: "draft", changes: ["Add 20 × Small Pump at 150 GBP."] });
    expect(agreedValue(p)).toBe(40 * 150 + 10 * 12 * 30); // not counted until the funder approves the amendment
  });
  it("gives a new price as a new line, keeping the old line and its price", () => {
    const ps = step(sampleApproved(), { action: "prp-line-add", id: "P-0001", itemId: "ORPH", qty: 5, kind: "living", months: 12, price: 32 }).value;
    expect(P(ps).lines.map((l) => l.price)).toEqual([150, 30, 32]);
  });
  it("closes an approved line at what was released, and nothing can change while the funder has the amendment", () => {
    let ps = step(sampleApproved(), { action: "prp-pay", id: "P-0001", date: "2027-02-03", amount: 3600 }).value;
    ps = step(ps, { action: "prp-line-close", id: "P-0001", lineId: "L1", reason: "Site flooded" }).value;
    expect(P(ps).lines[0]!.closed).toEqual({ qty: 20, version: 2, reason: "Site flooded" });
    ps = step(ps, { action: "prp-send", id: "P-0001" }).value;
    const r = applyProposalAction(ps, { action: "prp-line-add", id: "P-0001", itemId: "CAMP", qty: 1, kind: "once" }, STAFF, AT);
    expect(r && "error" in r && r.error).toMatch(/with the funder/);
  });
  it("writes every change to the proposal's log", () => {
    expect(P(sampleApproved()).log.map((l) => l.text)).toContain("Proposal approved by the funder.");
  });
});

describe("where it stands", () => {
  it("moves from draft, to the funder, to waiting for payment once partners are chosen", () => {
    expect(statusOf(P(sampleDraft()))).toBe("draft");
    expect(statusOf(P(step(step(sampleDraft(), { action: "prp-tranche-add", id: "P-0001", amount: 100, releases: [{ lineId: "L1", qty: 1 }] }).value, { action: "prp-send", id: "P-0001" }).value))).toBe("with-funder");
    expect(statusOf(P(sampleApproved()))).toBe("waiting-payment");
  });
});

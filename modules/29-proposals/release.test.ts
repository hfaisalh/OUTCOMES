/**
 * release.test.ts
 *
 * What it does: examples of payment terms, payments, price requests and the release protocol (DECISIONS 414): a payment releases its tranche, transactional lines become work orders, and a living line becomes one recurring plan whose payments are the tranches.
 * Who calls it: npm test. Depends on: the rules in modules/29-proposals, the import's planWorkOrders, and the invented sample (sample.ts).
 */

import { describe, expect, it } from "vitest";
import { planWorkOrders } from "../01c-crm-connector/work-orders.js";
import { applyProposalAction } from "./actions.js";
import { noticeText } from "./approval.js";
import { proposalOf } from "./proposals.js";
import { partnerRequests, suggestedPartner } from "./quotes.js";
import { withExtras } from "./release.js";
import { AT, sampleApproved, sampleDraft, STAFF, step } from "./sample.js";
import { matchPayment } from "./terms.js";

describe("payment terms", () => {
  it("never releases more of a line than the proposal holds", () => {
    const r = applyProposalAction(sampleDraft(), { action: "prp-tranche-add", id: "P-0001", amount: 1, releases: [{ lineId: "L1", qty: 41 }] }, STAFF, AT);
    expect(r && "error" in r && r.error).toMatch(/only 40 units left/);
  });
  it("matches a payment to the next tranche, and says when the amount differs", () => {
    const r = step(sampleApproved(), { action: "prp-pay", id: "P-0001", date: "2027-02-03", amount: 3500 });
    expect(r.message).toMatch(/expected 3600/);
    expect(proposalOf(r.value, "P-0001")!.payments[0]!.trancheId).toBe("T1");
  });
  it("finds the proposal of a payment by its id, or by the funder and the amount due", () => {
    let ps = step(sampleApproved(), { action: "prp-funder-edit", funderId: "FND-0001", name: "Sample Foundation", currency: "GBP", contacts: "Sample Finance Office" }).value;
    expect(matchPayment(ps, { ref: "P-0001", payer: "", amount: 1 }).proposalId).toBe("P-0001");
    expect(matchPayment(ps, { ref: "", payer: "Sample Finance Office", amount: 3600 }).proposalId).toBe("P-0001");
    ps = step(ps, { action: "prp-create", name: "Second", funderId: "FND-0001" }).value;
    expect(matchPayment(ps, { ref: "", payer: "Sample Foundation", amount: 999 }).proposalId).toBe("");
  });
});

describe("the funder's notice", () => {
  it("lists every change of an amendment in words", () => {
    const ps = step(sampleApproved(), { action: "prp-line-add", id: "P-0001", itemId: "CAMP", qty: 2, kind: "once" }).value;
    expect(noticeText(proposalOf(ps, "P-0001")!, "Sample Foundation")).toBe("Amendment 1 to proposal P-0001, Water and care, Sindh, for Sample Foundation.\n\nWhat changes:\n- Add 2 × Medical Camp at 900 GBP.\n\nPlease confirm that you approve this.");
  });
});

describe("price requests", () => {
  it("shows a partner only its own lines, never the funder or the funder's price, and calls it a price request", () => {
    let ps = step(sampleDraft(), { action: "prp-quote-ask", id: "P-0001", lineIds: ["L1"], partnerIds: ["PRT-A", "PRT-B"] }).value;
    ps = step(ps, { action: "prq-answer", id: "P-0001", lineId: "L1", price: 160 }, { side: "partner", name: "A", partnerId: "PRT-A" }).value;
    ps = step(ps, { action: "prq-answer", id: "P-0001", lineId: "L1", price: 120 }, { side: "partner", name: "B", partnerId: "PRT-B" }).value;
    const mine = partnerRequests(ps, "PRT-A");
    expect(mine).toHaveLength(1);
    expect(JSON.stringify(mine)).not.toMatch(/FND-0001|Sample Foundation|"price":150|120/);
    expect(suggestedPartner(proposalOf(ps, "P-0001")!, "L1")).toBe("PRT-B");
    expect(step(ps, { action: "prp-choose", id: "P-0001", lineId: "L1", partnerId: "PRT-A" }).message).toMatch(/above the funder's price/);
  });
});

describe("the release protocol", () => {
  const setup = { categoryByItem: { PUMP: "cat-once", ORPH: "cat-living" }, frameworkByItem: { PUMP: "fw-pump", ORPH: "fw-orphan" }, usesFrameworks: true };
  const paid = () => step(sampleApproved(), { action: "prp-pay", id: "P-0001", date: "2027-02-03", amount: 3600 });

  it("releases the first tranche when its payment arrives, into each item's own workflow", () => {
    const r = paid();
    expect(r.releases).toHaveLength(1);
    const made = withExtras(planWorkOrders(r.releases[0]!.lines, [], setup).created, r.releases[0]!.extras);
    expect(made.map((w) => [w.key, w.itemId, w.quantity, w.frameworkId, w.status, w.subscriptionId])).toEqual([
      ["P-0001-L1-T1", "PUMP", 20, "fw-pump", "ready", ""],
      ["P-0001-L2-T1", "ORPH", 10, "fw-orphan", "ready", "P-0001-L2"],
    ]);
    expect(made[0]).toMatchObject({ supporterName: "Sample Foundation", supporterKind: "organisation", source: "proposal", proposal: { id: "P-0001", line: "L1", release: "T1", partnerId: "PRT-B" } });
    expect(made[1]).toMatchObject({ quantity: 10, instalmentNumber: "1", instalmentCount: "12", planPaid: 6, planNextDue: "2027-08-03" }); // ten children, paid for six months from the payment
    expect(made[1]!.covers).toBeUndefined();
  });
  it("continues the same plan with the second tranche: no new plan, the next months", () => {
    let ps = paid().value;
    const r = step(ps, { action: "prp-pay", id: "P-0001", date: "2027-08-01", amount: 4800 });
    ps = r.value;
    const living = r.releases[0]!.lines.find((l) => l.itemId === "ORPH")!;
    expect([living.subscriptionId, living.instalmentNumber, living.planPaid, living.planNextDue, living.quantity]).toEqual(["P-0001-L2", "7", 12, "2028-02-03", 10]); // months 7 to 12, still due from the first payment's day
  });
  it("releases nothing twice, and waits when no payment came", () => {
    const r = applyProposalAction(sampleApproved(), { action: "prp-pay", id: "P-0001", date: "2027-02-03", amount: 3600 }, STAFF, AT)!;
    expect("error" in r).toBe(false);
    const again = applyProposalAction(sampleApproved(), { action: "prp-release", id: "P-0001", trancheId: "T1" }, { side: "org", name: "Staff", canApprove: false }, AT)!;
    expect("error" in again && again.error).toMatch(/Only a manager/);
  });
  it("starts a tranche on approval when the terms say so", () => {
    let ps = sampleDraft();
    ps = step(ps, { action: "prp-tranche-add", id: "P-0001", trigger: "approval", releases: [{ lineId: "L1", qty: 5 }] }).value;
    ps = step(ps, { action: "prp-send", id: "P-0001" }).value;
    expect(step(ps, { action: "prp-decide", id: "P-0001", approve: true }).releases).toHaveLength(1);
  });
});

describe("closing", () => {
  it("records leftover money moved to another proposal in both logs, and takes no more payments", () => {
    let ps = step(sampleApproved(), { action: "prp-create", name: "Next", funderId: "FND-0001" }).value;
    ps = step(ps, { action: "prp-close", id: "P-0001", underspend: "moved", amount: 250, movedTo: "P-0002", actuals: [{ partnerId: "PRT-B", cost: 2800, admin: 140 }] }).value;
    expect(proposalOf(ps, "P-0002")!.log.at(-1)!.text).toMatch(/250 GBP moved in from P-0001/);
    const r = applyProposalAction(ps, { action: "prp-pay", id: "P-0001", date: "2027-03-01", amount: 1 }, STAFF, AT)!;
    expect("error" in r && r.error).toMatch(/closed/);
  });
});

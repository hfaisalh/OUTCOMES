/**
 * agreements.test.ts
 *
 * What it does: tests the agreements library (DECISIONS 343) on invented partners and rates: the draft, MWF's approval, the partner's approval or decline, active only when both approve, a new price closing the old agreement, what each side sees, assignments keeping their agreement, and carrying over the old rates.
 * Who calls it: vitest. Depends on: agreements.ts.
 */
import { describe, expect, it } from "vitest";
import { agreementOn, diffRates, carryOver, createAgreement, editAgreement, emptyAgreements, forPartner, orgApprove, partnerApprove, partnerDecline, rateFor, removeDraft, stampAgreements, statusOf, waitingFor, withdraw, type Agreement, type Agreements } from "./agreements.js";

const rates = (rate = 40) => [{ itemId: "I10", rate, currency: "gbp", inclusive: true }];
const ok = <T,>(r: { value: T } | { error: string }): T => { if ("error" in r) throw new Error(r.error); return r.value; };
const made = (from = "2026-01-01", r = 40, partnerId = "p1"): { ag: Agreements; id: string } => { const v = ok(createAgreement(emptyAgreements(), { partnerId, from, rates: rates(r) }, "Sam", "2026-01-01T00:00:00Z")); return { ag: v.agreements, id: v.id }; };
const active = (from = "2026-01-01", r = 40): Agreements => { const { ag, id } = made(from, r); return ok(partnerApprove(ok(orgApprove(ag, id, "Sam", "t")), id, "p1", "Pat", "t")); };

describe("making an agreement", () => {
  it("starts as a draft with a permanent ID, and tidies what was typed", () => {
    const { ag, id } = made();
    expect(id).toBe("AGR-0001");
    expect(ag.records[0]).toMatchObject({ partnerId: "p1", from: "2026-01-01", rates: [{ itemId: "I10", rate: 40, currency: "GBP", inclusive: true }] });
    expect(statusOf(ag.records[0] as Agreement, "2026-02-01")).toBe("draft");
  });
  it("refuses a missing start, no rates, a repeated benefit, a bad rate or currency", () => {
    const base = { partnerId: "p1", from: "2026-01-01", rates: rates() };
    const bad = (over: object) => createAgreement(emptyAgreements(), { ...base, ...over } as never, "S", "t");
    expect(bad({ from: "soon" })).toHaveProperty("error");
    expect(bad({ rates: [] })).toHaveProperty("error");
    expect(bad({ rates: [...rates(), ...rates()] })).toHaveProperty("error");
    expect(bad({ rates: rates(0) })).toHaveProperty("error");
    expect(bad({ rates: [{ ...rates()[0], currency: "pounds" }] })).toHaveProperty("error");
    expect(bad({ partnerId: "" })).toHaveProperty("error");
  });
  it("must start after the last agreement that was sent to the partner", () => {
    const sent = active("2026-03-01");
    expect(createAgreement(sent, { partnerId: "p1", from: "2026-03-01", rates: rates(45) }, "S", "t")).toHaveProperty("error");
    expect(createAgreement(sent, { partnerId: "p1", from: "2026-06-01", rates: rates(45) }, "S", "t")).toHaveProperty("value");
  });
});

describe("approval by both sides", () => {
  it("is active only when the organisation and the partner have both approved, and from its start day", () => {
    const { ag, id } = made("2026-02-01");
    const sent = ok(orgApprove(ag, id, "Sam", "t"));
    expect(statusOf(sent.records[0] as Agreement, "2026-03-01")).toBe("awaiting-partner");
    expect(agreementOn(sent.records, "p1", "2026-03-01")).toBeUndefined(); // one approval is not enough
    const both = ok(partnerApprove(sent, id, "p1", "Pat", "t"));
    expect(statusOf(both.records[0] as Agreement, "2026-01-15")).toBe("scheduled");
    expect(statusOf(both.records[0] as Agreement, "2026-03-01")).toBe("active");
    expect(agreementOn(both.records, "p1", "2026-03-01")?.id).toBe(id);
    expect(agreementOn(both.records, "p1", "2026-01-31")).toBeUndefined(); // before it starts
  });
  it("lets the partner approve only its own agreement, and only once the organisation has sent it", () => {
    const { ag, id } = made();
    expect(partnerApprove(ag, id, "p1", "Pat", "t")).toHaveProperty("error"); // still a draft
    const sent = ok(orgApprove(ag, id, "Sam", "t"));
    expect(partnerApprove(sent, id, "p2", "Mallory", "t")).toEqual({ error: "That agreement was not found." });
    expect(partnerDecline(sent, id, "p2", "Mallory", "t", "no")).toHaveProperty("error");
  });
  it("lets the partner decline with a reason, and the organisation correct it and send it again", () => {
    const { ag, id } = made();
    const sent = ok(orgApprove(ag, id, "Sam", "t"));
    expect(partnerDecline(sent, id, "p1", "Pat", "t", "  ")).toHaveProperty("error");
    const declined = ok(partnerDecline(sent, id, "p1", "Pat", "t", "The rate is too low"));
    expect(statusOf(declined.records[0] as Agreement, "2026-02-01")).toBe("declined");
    const fixed = ok(editAgreement(declined, id, { from: "2026-01-01", rates: rates(50) }, "Sam"));
    expect(statusOf(fixed.records[0] as Agreement, "2026-02-01")).toBe("draft");
    expect(fixed.records[0]?.rates[0]?.rate).toBe(50);
    expect(fixed.records[0]?.declined).toBeUndefined();
  });
  it("takes back an agreement the partner has not answered, but not one already approved", () => {
    const { ag, id } = made();
    const sent = ok(orgApprove(ag, id, "Sam", "t"));
    expect(statusOf(ok(withdraw(sent, id)).records[0] as Agreement, "2026-02-01")).toBe("draft");
    expect(withdraw(ok(partnerApprove(sent, id, "p1", "Pat", "t")), id)).toHaveProperty("error");
  });
});

describe("nothing is edited once approved, and a new price is a new agreement", () => {
  it("refuses to edit an approved agreement, and keeps what the partner has seen", () => {
    const a = active();
    expect(editAgreement(a, "AGR-0001", { from: "2026-01-01", rates: rates(99) }, "S")).toHaveProperty("error");
    expect(removeDraft(a, "AGR-0001")).toHaveProperty("error");
    expect(removeDraft(made().ag, "AGR-0001")).toEqual({ value: { counter: 1, records: [] } });
  });
  it("closes the old agreement the day before the new one starts, and keeps it as history", () => {
    const first = active("2026-01-01", 40);
    const v = ok(createAgreement(first, { partnerId: "p1", from: "2026-07-01", rates: rates(45) }, "Sam", "t"));
    const done = ok(partnerApprove(ok(orgApprove(v.agreements, v.id, "Sam", "t")), v.id, "p1", "Pat", "t"));
    expect(done.records.find((a) => a.id === "AGR-0001")?.to).toBe("2026-06-30");
    expect(rateFor(done.records, "p1", "I10", "2026-06-30")).toMatchObject({ agreementId: "AGR-0001", rate: { rate: 40 } });
    expect(rateFor(done.records, "p1", "I10", "2026-07-01")).toMatchObject({ agreementId: "AGR-0002", rate: { rate: 45 } });
    expect(statusOf(done.records[0] as Agreement, "2026-08-01")).toBe("ended");
    expect(rateFor(done.records, "p1", "I99", "2026-07-01")).toBeUndefined(); // no rate agreed for that benefit
  });
});

describe("what each side sees", () => {
  it("shows a partner only its own agreements, never a draft, and counts those waiting for it", () => {
    const { ag, id } = made("2026-01-01", 40, "p1");
    expect(forPartner(ag.records, "p1")).toEqual([]);
    const sent = ok(orgApprove(ag, id, "Sam", "t"));
    expect(forPartner(sent.records, "p1")).toHaveLength(1);
    expect(forPartner(sent.records, "p2")).toEqual([]);
    expect(waitingFor(sent.records, "p1")).toBe(1);
    expect(waitingFor(ok(partnerApprove(sent, id, "p1", "Pat", "t")).records, "p1")).toBe(0);
  });
});

describe("assignments keep their agreement", () => {
  it("stamps the agreement in force on the day of the assignment, and never changes one already stamped", () => {
    const a = active("2026-01-01");
    const stamped = stampAgreements([{ partnerId: "p1", at: "2026-02-05T09:00:00Z" }, { partnerId: "p1", at: "2025-12-01T09:00:00Z" }, { partnerId: "p2", at: "2026-02-05T09:00:00Z" }, { partnerId: "p1", at: "2026-02-05T09:00:00Z", agreementId: "AGR-0009" }], a.records);
    expect(stamped.map((x) => x.agreementId)).toEqual(["AGR-0001", undefined, undefined, "AGR-0009"]);
  });
});

describe("the rates kept before agreements existed", () => {
  it("become an agreement that is already approved on both sides, one for each partner that had rates", () => {
    const c = carryOver([{ id: "p1", benefitTerms: { I10: { costPerUnit: 38, currency: "gbp", inclusive: false, note: "plus travel" }, I11: { capacity: 5 } } }, { id: "p2", benefitTerms: {} }, { id: "p3", benefitTerms: { I10: { costPerUnit: 12, currency: "PKR" } } }], "Carried over", "2026-11-28T00:00:00Z");
    expect(c.records.map((a) => [a.id, a.partnerId, a.rates.length])).toEqual([["AGR-0001", "p1", 1], ["AGR-0002", "p3", 1]]);
    expect(c.records[0]).toMatchObject({ carriedOver: true, rates: [{ itemId: "I10", rate: 38, currency: "GBP", inclusive: false, note: "plus travel" }] });
    expect(statusOf(c.records[0] as Agreement, "2026-11-28")).toBe("active");
    expect(c.counter).toBe(2);
  });
});

describe("the requests the screens make", () => {
  it("lets the organisation make, send and take back, and the partner approve, each only on its own side", async () => {
    const { applyAgreementAction } = await import("./actions.js");
    const org = { side: "org" as const, name: "Sam" };
    const partner = { side: "partner" as const, name: "Pat", partnerId: "p1" };
    const made = applyAgreementAction(emptyAgreements(), { action: "agr-create", partnerId: "p1", from: "2026-01-01", rates: rates() }, org, "t");
    if (!made || "error" in made) throw new Error("not made");
    expect(made.id).toBe("AGR-0001");
    expect(applyAgreementAction(made.value, { action: "agr-approve", id: "AGR-0001" }, partner, "t")).toHaveProperty("error"); // a draft cannot be approved by the partner
    expect(applyAgreementAction(made.value, { action: "agr-create", partnerId: "p1", from: "2026-02-01", rates: rates() }, partner, "t")).toBeNull(); // a partner cannot make one
    const sent = applyAgreementAction(made.value, { action: "agr-send", id: "AGR-0001" }, org, "t");
    if (!sent || "error" in sent) throw new Error("not sent");
    expect(applyAgreementAction(sent.value, { action: "agr-send", id: "AGR-0001" }, partner, "t")).toBeNull(); // a partner cannot approve for MWF
    const done = applyAgreementAction(sent.value, { action: "agr-approve", id: "AGR-0001" }, partner, "t");
    expect(done && "value" in done && statusOf(done.value.records[0] as Agreement, "2026-02-01")).toBe("active");
    expect(applyAgreementAction(emptyAgreements(), { action: "gift-priority" }, org, "t")).toBeNull();
  });
});

describe("a new version of an agreement (DECISIONS 344)", () => {
  const two = [{ itemId: "I10", rate: 40, currency: "GBP", inclusive: true }, { itemId: "I11", rate: 20, currency: "GBP", inclusive: true }];
  const base = () => { const v = ok(createAgreement(emptyAgreements(), { partnerId: "p1", from: "2026-01-01", rates: two }, "Sam", "t")); return ok(partnerApprove(ok(orgApprove(v.agreements, v.id, "Sam", "t")), v.id, "p1", "Pat", "t")); };
  it("lists what changed, what was added, what was left out and what stays", () => {
    const d = diffRates(two as never, [{ itemId: "I10", rate: 45, currency: "GBP", inclusive: true }, { itemId: "I12", rate: 9, currency: "GBP", inclusive: true }] as never);
    expect(d).toEqual({ changed: [{ itemId: "I10", currency: "GBP", from: 40, to: 45 }], added: ["I12"], dropped: ["I11"], unchanged: [] });
    expect(diffRates(two as never, two as never).unchanged).toEqual(["I10", "I11"]);
  });
  it("makes a version from the one before, and records which it revises", () => {
    const v = ok(createAgreement(base(), { partnerId: "p1", from: "2026-07-01", rates: [{ ...two[0], rate: 45 }, two[1]] as never, revises: "AGR-0001" }, "Sam", "t"));
    expect(v.agreements.records.find((a) => a.id === v.id)?.revises).toBe("AGR-0001");
  });
  it("will not leave a benefit out by accident, but accepts it once confirmed", () => {
    const rates = [{ ...two[0], rate: 45 }] as never;
    const r = createAgreement(base(), { partnerId: "p1", from: "2026-07-01", rates, revises: "AGR-0001" }, "Sam", "t");
    expect(r).toHaveProperty("error");
    expect((r as { error: string }).error).toContain("I11");
    expect(createAgreement(base(), { partnerId: "p1", from: "2026-07-01", rates, revises: "AGR-0001", dropOk: true }, "Sam", "t")).toHaveProperty("value");
  });
  it("refuses a version of an agreement that is not there, or of another partner", () => {
    expect(createAgreement(base(), { partnerId: "p1", from: "2026-07-01", rates: two as never, revises: "AGR-0099" }, "Sam", "t")).toHaveProperty("error");
    expect(createAgreement(base(), { partnerId: "p2", from: "2026-07-01", rates: two as never, revises: "AGR-0001" }, "Sam", "t")).toHaveProperty("error");
  });
  it("applies the same check when a draft version is corrected", () => {
    const v = ok(createAgreement(base(), { partnerId: "p1", from: "2026-07-01", rates: two as never, revises: "AGR-0001" }, "Sam", "t"));
    expect(editAgreement(v.agreements, v.id, { from: "2026-07-01", rates: [two[0]] as never }, "Sam")).toHaveProperty("error");
    expect(editAgreement(v.agreements, v.id, { from: "2026-07-01", rates: [two[0]] as never, dropOk: true }, "Sam")).toHaveProperty("value");
  });
});

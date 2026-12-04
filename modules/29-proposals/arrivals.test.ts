/**
 * arrivals.test.ts
 *
 * What it does: examples of a funder's payment arriving from the CRM as a gift (DECISIONS 505): recognised by the funder's price list, kept waiting, matched to a proposal, counted once, and released by the payment terms. Invented funder and gifts only.
 * Who calls it: vitest. Depends on: arrivals.ts and the sample proposals in sample.ts.
 */

import { describe, expect, it } from "vitest";
import { arrivalsOf, attachWaiting, funderOfCatalogue, matchArrival, suggestBreakdown, takeArrivals, type ArrivalLine } from "./arrivals";
import { AT, sampleApproved, sampleDraft, step } from "./sample";
import type { Proposals } from "./types";

const withList = (ps: Proposals, list = "77"): Proposals => step(ps, { action: "prp-funder-edit", funderId: "FND-0001", name: "Sample Foundation", currency: "GBP", contacts: "", crmCatalogueId: list }).value;
const gift = (over: Partial<ArrivalLine> = {}): ArrivalLine => ({ lineId: "9001", needsFeedback: true, priceListId: "77", transactionRef: "MWFUK-5001", paidDate: "2027-01-09", supporterName: "Sample Foundation Finance", amount: 3600, lineTotal: 3600, quantity: 1, currency: "GBP", ...over });
const take = (ps: Proposals, lines: ArrivalLine[], inWork: string[] = []) => takeArrivals(ps, lines, new Set(inWork), AT);

describe("whose price list a gift is on", () => {
  it("ties a funder to its CRM price list, and keeps the ID when another save leaves it out", () => {
    const ps = withList(sampleDraft());
    expect(funderOfCatalogue(ps.funders, "77")?.id).toBe("FND-0001");
    expect(funderOfCatalogue(ps.funders, "1")).toBeUndefined();
    expect(funderOfCatalogue(ps.funders, "")).toBeUndefined();
    const again = step(ps, { action: "prp-funder-edit", funderId: "FND-0001", name: "Sample Foundation", currency: "GBP", contacts: "" }).value;
    expect(again.funders[0]!.crmCatalogueId).toBe("77");
  });
  it("refuses the same price list for two funders", () => {
    const ps = step(withList(sampleDraft()), { action: "prp-funder-add", name: "Other Sample Trust", currency: "GBP", allowSimilar: true }).value;
    expect(() => step(ps, { action: "prp-funder-edit", funderId: "FND-0002", name: "Other Sample Trust", currency: "GBP", contacts: "", crmCatalogueId: "77" })).toThrow("Another funder already has that CRM price list.");
  });
});

describe("a funder payment at the pick-up", () => {
  it("is taken out of the ordinary gifts and waits, once", () => {
    const ps = withList(sampleApproved());
    const first = take(ps, [gift(), gift({ lineId: "9002", priceListId: "1" })]);
    expect(first.taken).toEqual(["9001"]);
    expect(arrivalsOf(first.proposals)).toEqual([{ id: "9001", funderId: "FND-0001", date: "2027-01-09", amount: 3600, currency: "GBP", ref: "MWFUK-5001", payer: "Sample Foundation Finance", at: AT }]);
    const again = take(first.proposals, [gift()]);
    expect([again.taken, again.changed, arrivalsOf(again.proposals).length]).toEqual([["9001"], false, 1]);
  });
  it("only when the gift asks for feedback", () => {
    expect(take(withList(sampleApproved()), [gift({ needsFeedback: false })]).taken).toEqual([]);
  });
  it("follows the CRM when a waiting payment's amount is corrected", () => {
    const first = take(withList(sampleApproved()), [gift()]);
    expect(arrivalsOf(take(first.proposals, [gift({ lineTotal: 3500 })]).proposals)[0]!.amount).toBe(3500);
  });
  it("never changes a gift already in work: it goes to a person", () => {
    const got = take(withList(sampleApproved()), [gift()], ["9001"]);
    expect(got.taken).toEqual([]);
    expect(got.inWork).toEqual([{ lineId: "9001", funder: "Sample Foundation" }]);
    expect(arrivalsOf(got.proposals)).toEqual([]);
  });
});

describe("matching and counting", () => {
  it("suggests the proposal whose next payment expects the amount, and releases its term when counted", () => {
    const ps = take(withList(sampleApproved()), [gift()]).proposals;
    expect(matchArrival(ps, arrivalsOf(ps)[0]!)).toMatchObject({ proposalId: "P-0001", candidates: ["P-0001"] });
    const done = step(ps, { action: "prp-arrival", id: "P-0001", arrivalId: "9001" });
    expect(arrivalsOf(done.value)).toEqual([]);
    expect(done.value.records[0]!.payments[0]).toMatchObject({ amount: 3600, source: "crm", giftKey: "9001", trancheId: "T1", ref: "MWFUK-5001" });
    expect(done.releases.length).toBe(1);
    // the same gift coming again is not a second payment
    expect(take(done.value, [gift()])).toMatchObject({ taken: ["9001"], changed: false });
  });
  it("says so when the funder has no proposal yet, and nothing can be counted", () => {
    let ps = step(sampleDraft(), { action: "prp-funder-add", name: "Other Sample Trust", currency: "GBP", allowSimilar: true }).value;
    ps = step(ps, { action: "prp-funder-edit", funderId: "FND-0002", name: "Other Sample Trust", currency: "GBP", contacts: "", crmCatalogueId: "88" }).value;
    ps = take(ps, [gift({ priceListId: "88" })]).proposals;
    expect(matchArrival(ps, arrivalsOf(ps)[0]!)).toEqual({ proposalId: "", candidates: [], why: "No proposal for this funder yet." });
    expect(() => step(ps, { action: "prp-arrival", id: "P-0001", arrivalId: "9001" })).toThrow("Choose one of this funder's proposals.");
  });
  it("takes the proposal the gift carries before anything else", () => {
    const ps = take(withList(sampleApproved()), [gift({ lineTotal: 10, proposalRef: "P-0001" })]).proposals;
    expect(matchArrival(ps, arrivalsOf(ps)[0]!).why).toBe("The gift carries proposal P-0001.");
  });
  it("never converts: a payment in another currency is not counted", () => {
    const ps = take(withList(sampleApproved()), [gift({ currency: "USD" })]).proposals;
    expect(() => step(ps, { action: "prp-arrival", id: "P-0001", arrivalId: "9001" })).toThrow("Prices are never converted");
  });
});

describe("a payment that comes before its payment term", () => {
  it("waits, is offered a breakdown at the proposal's prices, and pays the term once the funder approves it", () => {
    // approved with no payment terms at all
    let ps = step(step(withList(sampleDraft()), { action: "prp-send", id: "P-0001" }).value, { action: "prp-decide", id: "P-0001", approve: true }).value;
    ps = take(ps, [gift({ lineTotal: 2000 })]).proposals;
    const counted = step(ps, { action: "prp-arrival", id: "P-0001", arrivalId: "9001" });
    expect(counted.releases).toEqual([]);
    expect(counted.value.records[0]!.payments[0]!.trancheId).toBeUndefined();
    // 2,000 at 150 a pump is 13 pumps (1,950); 50 does not cover a month of ten children at 30 each
    const sug = suggestBreakdown(counted.value.records[0]!, 2000);
    expect(sug.lines.map((l) => [l.itemName, l.qty, l.cost])).toEqual([["Small Pump", 13, 1950], ["Orphan Sponsorship", 0, 0]]);
    expect([sug.used, sug.over]).toEqual([1950, 50]);
    // the breakdown is written as a payment term in an amendment; approving it releases the work with no second payment
    ps = step(counted.value, { action: "prp-tranche-add", id: "P-0001", label: "First payment", amount: 2000, trigger: "payment", releases: [{ lineId: "L1", qty: 13 }] }).value;
    ps = step(ps, { action: "prp-send", id: "P-0001" }).value;
    const approved = step(ps, { action: "prp-decide", id: "P-0001", approve: true });
    expect(approved.value.records[0]!.payments[0]!.trancheId).toBe("T1");
    expect(approved.releases.length).toBe(1);
    expect(attachWaiting(approved.value.records[0]!)).toBe(approved.value.records[0]);
  });
});

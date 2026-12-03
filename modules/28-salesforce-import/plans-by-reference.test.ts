/**
 * plans-by-reference.test.ts
 *
 * What it does: shows that a gift's reference names its Direct Debit plan (DECISIONS 465): "DD-225A-3" is Direct Debit 225, sponsorship A.
 * Invented data only.
 * Who calls it: vitest. Depends on: adapter.ts and plans.ts.
 */
import { describe, expect, it } from "vitest";
import { adaptSalesforce, type SfOptions } from "./adapter";
import type { SfRecord } from "./files";
import { ddPlan } from "./plans";

// --- Sample data ---
let n = 0;
const gift = (date: string, ref: string, over: Record<string, string> = {}): SfRecord => ({
  Name: `GTD-${String(++n).padStart(4, "0")}`, "Legacy Donor Name": "100001 - Ms Sample Person", "Legacy Reference No.": ref, "Donation Date": date, Status: "Paid", "Converted Original Amount": "30.00",
  "Payment Method": "Direct Debit", Channel: "Recurring Schedule", "Outcome Activity: Name": "Orphan Sponsorship Where Most Needed", "Outcome Activity: Benefit: Benefit Name": "Orphan Sponsorship",
  Intention: "Sadaqah", "Website Order Id": "-", "Gift Commitment: Name": "-", Quantity: "1.00", ...over,
});
const options: SfOptions = { today: "2026-11-30", from: "2026-01-01", benefitAs: {}, sameDonors: [], includeWebsite: false };
const rows = (lines: SfRecord[]) => adaptSalesforce({ gifts: lines, tags: lines.map((g) => ({ "Gift Transaction Designation Name": g["Name"]!, "Is Implementable?": "1" })), problems: [] }, [], options).rows;
const plans = (lines: SfRecord[]): number => new Set(rows(lines).map((r) => r["subscription_id"])).size;

// --- Examples ---
describe("reading the reference", () => {
  it("takes the Direct Debit and the sponsorship letter, with or without a payment number, however the gift was paid", () => {
    expect(ddPlan(gift("05/08/2026", "DD-225-3"))).toBe("225");
    expect(ddPlan(gift("05/08/2026", "dd-225a-3"))).toBe("225A");
    expect(ddPlan(gift("05/08/2026", "DD-225A"))).toBe("225A");
    expect(ddPlan(gift("05/08/2026", "DD-225-3", { "Payment Method": "Credit / Debit Card" }))).toBe("225"); // a missed month caught up by card
  });
  it("takes nothing from a reference of another kind", () => {
    expect(ddPlan(gift("05/08/2026", "R-601-390"))).toBe("");
    expect(ddPlan(gift("05/08/2026", "DD-225-3-X"))).toBe("");
  });
});

describe("payments of one Direct Debit", () => {
  it("are one plan although the amount changed and a month was missed", () => {
    const lines = [gift("05/05/2026", "DD-225-1"), gift("05/06/2026", "DD-225"), gift("05/09/2026", "DD-225-3", { "Converted Original Amount": "35.00" })];
    expect(plans(lines)).toBe(1);
    expect(rows(lines).map((r) => r["instalment_number"])).toEqual(["1", "2", "3"]);
  });
  it("are two plans when the letters differ: two sponsorships on one Direct Debit", () => {
    expect(plans([gift("05/08/2026", "DD-225A-1"), gift("05/08/2026", "DD-225B-1"), gift("05/09/2026", "DD-225A-2"), gift("05/09/2026", "DD-225B-2")])).toBe(2);
  });
  it("are two plans when one Direct Debit pays for two benefits", () => {
    expect(plans([gift("05/08/2026", "DD-225-1"), gift("05/08/2026", "DD-225-1", { "Outcome Activity: Benefit: Benefit Name": "Hifz Sponsorship" })])).toBe(2);
  });
});

describe("two Direct Debits of one donor for the same benefit and amount", () => {
  it("are two plans, where the pattern alone would have made one or mixed them", () => {
    expect(plans([gift("05/08/2026", "DD-225-1"), gift("20/08/2026", "DD-300-1"), gift("05/09/2026", "DD-225-2"), gift("20/09/2026", "DD-300-2")])).toBe(2);
  });
});

describe("a plan that the pattern rule already had right", () => {
  it("keeps its ID, so everything assigned to it stays", () => {
    const lines = [gift("05/08/2026", "DD-225-1"), gift("05/09/2026", "DD-225-2")];
    expect(rows(lines)[0]!["subscription_id"]).toBe("SF-R:100001:orphan-sponsorship-where-most-needed:3000");
  });
});

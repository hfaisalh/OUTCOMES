/**
 * plans-by-benefit.test.ts
 *
 * What it does: shows that monthly payments are joined into a plan by benefit, not by outcome activity (DECISIONS 464),
 * and that a plan which was never split keeps the ID it had. Invented data only.
 * Who calls it: vitest. Depends on: adapter.ts.
 */
import { describe, expect, it } from "vitest";
import { adaptSalesforce, type SfOptions } from "./adapter";
import type { SfRecord } from "./files";

// --- Sample data ---
let n = 0;
const gift = (date: string, activity: string, over: Record<string, string> = {}): SfRecord => ({
  Name: `GTD-${String(++n).padStart(4, "0")}`, "Legacy Donor Name": "100001 - Ms Sample Person", "Legacy Reference No.": `R-${n}`, "Donation Date": date, Status: "Paid", "Converted Original Amount": "30.00",
  "Payment Method": "Cash", Channel: "Centre", "Outcome Activity: Name": activity, "Outcome Activity: Benefit: Benefit Name": "Orphan Sponsorship",
  Intention: "Sadaqah", "Website Order Id": "-", "Gift Commitment: Name": "-", Quantity: "1.00", ...over,
});
const options: SfOptions = { today: "2026-11-30", from: "2026-01-01", benefitAs: {}, sameDonors: [], includeWebsite: false };
const run = (lines: SfRecord[]) => adaptSalesforce({ gifts: lines, tags: lines.map((g) => ({ "Gift Transaction Designation Name": g["Name"]!, "Is Implementable?": "1" })), problems: [] }, [], options);
const plansOf = (lines: SfRecord[]): string[] => [...new Set(run(lines).rows.map((r) => r["subscription_id"] ?? ""))];

// --- Examples ---
describe("a sponsorship whose outcome activity changes from month to month", () => {
  const lines = [gift("05/08/2026", "Orphan Sponsorship August Appeal"), gift("05/09/2026", "Orphan Sponsorship September Appeal"), gift("05/10/2026", "Orphan Sponsorship October Appeal")];
  it("is one plan, with its payments numbered 1 to 3", () => {
    const rows = run(lines).rows;
    expect(new Set(rows.map((r) => r["subscription_id"])).size).toBe(1);
    expect(rows.map((r) => r["instalment_number"])).toEqual(["1", "2", "3"]);
  });
  it("gets an ID from its benefit when none of its payments was in a plan before", () => {
    expect(plansOf(lines)).toEqual(["SF-R:100001:orphan-sponsorship:3000"]);
  });
});

describe("a sponsorship that was two plans because its activity changed half way", () => {
  const lines = [gift("05/07/2026", "Orphan Appeal One"), gift("05/08/2026", "Orphan Appeal One"), gift("05/09/2026", "Orphan Appeal Two"), gift("05/10/2026", "Orphan Appeal Two")];
  it("is one plan, under the ID its earlier half already had, so what was assigned to it is kept", () => {
    expect(plansOf(lines)).toEqual(["SF-R:100001:orphan-appeal-one:3000"]);
    expect(run(lines).rows.map((r) => r["instalment_number"])).toEqual(["1", "2", "3", "4"]);
  });
});

describe("a plan that was never split", () => {
  it("keeps the ID it had when plans were joined by activity", () => {
    const lines = [gift("05/08/2026", "Orphan Sponsorship Where Most Needed"), gift("05/09/2026", "Orphan Sponsorship Where Most Needed")];
    expect(plansOf(lines)).toEqual(["SF-R:100001:orphan-sponsorship-where-most-needed:3000"]);
  });
});

describe("two sponsorships of one donor paid on the same day", () => {
  it("stay two plans, each with its own run of payments", () => {
    const lines = [gift("05/08/2026", "Orphan A"), gift("05/08/2026", "Orphan B"), gift("05/09/2026", "Orphan A"), gift("05/09/2026", "Orphan B")];
    const rows = run(lines).rows;
    expect(new Set(rows.map((r) => r["subscription_id"])).size).toBe(2);
    expect(rows.map((r) => r["instalment_number"]).sort()).toEqual(["1", "1", "2", "2"]);
  });
});

describe("payments for different benefits", () => {
  it("are never joined, even with the same amount", () => {
    const lines = [gift("05/08/2026", "Orphan"), gift("05/09/2026", "Hifz", { "Outcome Activity: Benefit: Benefit Name": "Hifz Sponsorship" })];
    expect(run(lines).rows.every((r) => r["is_recurring"] === "0")).toBe(true);
  });
});

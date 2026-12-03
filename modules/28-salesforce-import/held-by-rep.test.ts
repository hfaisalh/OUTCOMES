/**
 * held-by-rep.test.ts
 *
 * What it does: shows that a gift a rep collected and has not banked yet is loaded as received and marked (DECISIONS 464),
 * and that the mark goes when Salesforce later says Paid. Invented data only.
 * Who calls it: vitest. Depends on: adapter.ts, the feed reader and the work order rule.
 */
import { describe, expect, it } from "vitest";
import { MWF_CRM_CONFIG, readFeed } from "../01c-crm-connector/feed";
import { planWorkOrders } from "../01c-crm-connector/work-orders";
import { adaptSalesforce, type SfOptions } from "./adapter";
import type { SfRecord } from "./files";

// --- Sample data ---
const gift = (status: string, over: Record<string, string> = {}): SfRecord => ({
  Name: "GTD-0001", "Legacy Donor Name": "100001 - Ms Sample Person", "Legacy Reference No.": "R-1", "Donation Date": "05/10/2026", Status: status, "Converted Original Amount": "180.00",
  "Payment Method": "Cash", Channel: "Centre", "Outcome Activity: Name": "Small Pump", "Outcome Activity: Benefit: Benefit Name": "Small Pump",
  Intention: "Sadaqah", "Website Order Id": "-", "Gift Commitment: Name": "-", Quantity: "1.00", ...over,
});
const options: SfOptions = { today: "2026-11-30", from: "2026-01-01", benefitAs: {}, sameDonors: [], includeWebsite: false };
const run = (lines: SfRecord[]) => adaptSalesforce({ gifts: lines, tags: lines.map((g) => ({ "Gift Transaction Designation Name": g["Name"]!, "Is Implementable?": "1" })), problems: [] }, [], options);
const orders = (lines: SfRecord[], existing: Parameters<typeof planWorkOrders>[1] = []) => planWorkOrders(readFeed(run(lines).rows, MWF_CRM_CONFIG).lines, existing, { categoryByItem: {}, usesFrameworks: false });

// --- Examples ---
describe("a gift held by a rep", () => {
  it("is loaded as received, marked, with the rep's name when the file has it", () => {
    const row = run([gift("Held by Representative", { "Legacy Rep": "Sample Rep" })]).rows[0]!;
    expect([row["status"], row["held_by_rep"], row["rep_name"]]).toEqual(["Paid", "1", "Sample Rep"]);
  });
  it("becomes a work order with the mark", () => {
    const made = orders([gift("Held by Representative")]).created[0]!;
    expect(made.heldByRep).toBe(true);
  });
  it("loses the mark when a later upload says Paid, and nothing else changes", () => {
    const first = orders([gift("Held by Representative")]).created;
    const later = orders([gift("Paid")], first);
    expect(later.review).toEqual([]);
    expect(later.updated[0]!.heldByRep).toBeUndefined();
  });
});

describe("a gift that is not received", () => {
  it("is still left out: failed, pending, unpaid, refunded", () => {
    for (const status of ["Failed", "Pending", "Unpaid", "Fully Refunded", "Written-Off", "Canceled"]) expect(run([gift(status)]).leftOut.notPaid).toBe(1);
  });
});

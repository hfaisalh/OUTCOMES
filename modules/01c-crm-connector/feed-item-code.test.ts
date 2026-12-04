/**
 * feed-item-code.test.ts
 *
 * What it does: shows that an item is known by its code when the feed gives one, and that the order number is read under either of its names, or from the order reference (DECISIONS 475, 499).
 * Invented data only.
 * Who calls it: vitest. Depends on: feed.ts and work-orders.ts.
 */
import { describe, expect, it } from "vitest";
import { MWF_CRM_CONFIG, readFeed } from "./feed";
import { planWorkOrders } from "./work-orders";

const row = (over: Record<string, string> = {}): Record<string, string> => ({ line_id: "1001", transaction_ref: "REF-1001", status: "paid", paid_at: "2026-08-26 10:00:00", supporter_id: "D1", supporter_name: "Sample Person", item_id: "53", item_name: "Orphan Sponsorship", item_feedback: "2", is_recurring: "0", amount: "35", quantity: "1", ...over });
const line = (over: Record<string, string> = {}) => readFeed([row(over)], MWF_CRM_CONFIG).lines[0]!;

describe("the item of a gift", () => {
  it("is known by its code when the feed gives one, as the CRM's API does", () => {
    expect(line({ item_code: "MWF-ORP-001" }).itemId).toBe("MWF-ORP-001");
  });
  it("is known by its own ID when the feed has no code, as before", () => {
    expect(line().itemId).toBe("53");
    expect(line({ item_code: "  " }).itemId).toBe("53");
  });
});

describe("the order number another system holds", () => {
  it("is read as order_no (the CRM's files) or receipt_no (its API)", () => {
    expect([line({ order_no: "5001" }).orderNo, line({ receipt_no: "5002" }).orderNo]).toEqual(["5001", "5002"]);
  });
  it("is read from the order reference when the feed has no column for it: the digits after the site prefix, or the whole of a number", () => {
    expect([line({ transaction_ref: "SITEA-123456" }).orderNo, line({ transaction_ref: "123457" }).orderNo]).toEqual(["123456", "123457"]);
  });
  it("is blank when the reference is of another shape, and its own column wins over the reference", () => {
    expect([line({ transaction_ref: "Donation 4411" }).orderNo, line({ transaction_ref: "" }).orderNo, line({ transaction_ref: "SITEA-123456", order_no: "9" }).orderNo]).toEqual(["", "", "9"]);
  });
});

describe("a gift saved under the item's ID, read again with its code", () => {
  it("is the same gift, and keeps the item it was saved with: an organisation read before this rule is cleared and read again", () => {
    const first = planWorkOrders(readFeed([row()], MWF_CRM_CONFIG).lines, [], { categoryByItem: {}, usesFrameworks: false }).created;
    const again = planWorkOrders(readFeed([row({ item_code: "MWF-ORP-001" })], MWF_CRM_CONFIG).lines, first, { categoryByItem: {}, usesFrameworks: false });
    expect(again.created).toEqual([]);
    expect([...again.updated, ...again.unchanged].map((w) => w.itemId)).toEqual(["53"]);
  });
});

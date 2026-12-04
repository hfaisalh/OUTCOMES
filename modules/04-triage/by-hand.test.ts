/**
 * by-hand.test.ts
 *
 * What it does: shows a gift that staff marked by hand for feedback being asked about on its own in Needs attention (DECISIONS 476). Invented data only.
 * Who calls it: vitest. Depends on: triage.ts, and the feed reader and work order rule that carry the mark.
 */
import { describe, expect, it } from "vitest";
import { MWF_CRM_CONFIG, readFeed } from "../01c-crm-connector/feed";
import { planWorkOrders, type WorkOrder } from "../01c-crm-connector/work-orders";
import { buildAttention } from "./triage";

const row = (id: string, over: Record<string, string> = {}): Record<string, string> => ({ line_id: id, transaction_ref: `REF-${id}`, status: "paid", paid_at: "2026-08-26 10:00:00", supporter_id: "D1", supporter_name: "Sample Person", item_id: "9", item_code: "MWF-GEN-001", item_name: "Where Most Needed", item_feedback: "2", is_recurring: "0", amount: "500", quantity: "1", ...over });
const orders = (rows: Record<string, string>[], existing: WorkOrder[] = []) => planWorkOrders(readFeed(rows, MWF_CRM_CONFIG).lines, existing, { categoryByItem: {}, usesFrameworks: true });
const attention = (workOrders: WorkOrder[]) => buildAttention({ workOrders, review: [], issues: [], marks: {} } as never);

describe("a gift marked by hand in the CRM", () => {
  it("keeps the mark, and loses it if staff take the mark off", () => {
    const made = orders([row("1", { feedback_by_hand: "1" })]).created;
    expect(made[0]!.byHand).toBe(true);
    const later = orders([row("1")], made);
    expect([...later.updated, ...later.unchanged][0]!.byHand).toBeUndefined();
  });
  it("is asked about on its own, as a special request, with its gift to open", () => {
    const items = attention(orders([row("1", { feedback_by_hand: "1" })]).created);
    expect(items.map((i) => i.kind)).toEqual(["by_hand"]);
    expect(items[0]).toMatchObject({ title: "Special request: choose what this gift delivers", workOrderKey: "1" });
  });
  it("is not counted as a reason to give its whole item a workflow", () => {
    const items = attention(orders([row("1", { feedback_by_hand: "1" }), row("2", { item_id: "3", item_code: "MWF-WTR-002", item_name: "Small Pump" })]).created);
    expect(items.map((i) => [i.kind, i.itemName ?? ""])).toEqual([["by_hand", ""], ["unrouted", "Small Pump"]]);
  });
});

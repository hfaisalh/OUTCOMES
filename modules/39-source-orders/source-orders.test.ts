/**
 * source-orders.test.ts
 *
 * What it does: shows by example how Sources and Source orders behave (DECISIONS 531): the list of Sources, raising and approving an order, what it releases, the next month of a standing programme, and the one-origin rule.
 * Who calls it: `npx vitest run modules/39-source-orders`. Depends on: the rules of this folder. Invented names only.
 */

import { describe, expect, it } from "vitest";
import { applySourceAction, type SourceFacts } from "./actions.js";
import { originLabel, originsOf, sourceRefusal } from "./origin.js";
import { nextMonth, orderValue } from "./orders.js";
import { openSources } from "./sources.js";
import { emptySourceOrders, type SourceOrders } from "./types.js";

const at = "2027-01-05T09:00:00.000Z";
const manager = { name: "Sample Manager", canApprove: true }, officer = { name: "Sample Officer", canApprove: false };
const facts: SourceFacts = { projectIds: new Set(["free-meals", "gift-wells"]), refusal: (id) => (id === "gift-wells" ? sourceRefusal("Gift wells", ["gift"]) : ""), projectName: (id) => (id === "free-meals" ? "Free meals" : id), currency: "PKR" };

// Applies requests in turn and returns the result, failing loudly on a refusal that was not expected.
function run(so: SourceOrders, ...bodies: Record<string, unknown>[]): SourceOrders {
  for (const b of bodies) { const r = applySourceAction(so, b, manager, at, facts); if (!r || "error" in r) throw new Error(r ? r.error : "not understood"); so = r.value; }
  return so;
}
const order = { action: "so-create", name: "Free meals, January", sourceId: "SRC-01", projectId: "free-meals", reportTo: "Management committee", date: "2027-01-05", period: "2027-01", ref: "MIN-12" };
const withOrder = (): SourceOrders => run(emptySourceOrders(), { action: "so-source-add", name: "General funds" }, order);

describe("Sources", () => {
  it("are names only, never share a name, and are retired, not removed", () => {
    let so = run(emptySourceOrders(), { action: "so-source-add", name: "  Rental   income " });
    expect(so.sources).toEqual([{ id: "SRC-01", name: "Rental income" }]);
    expect(applySourceAction(so, { action: "so-source-add", name: "rental income" }, officer, at, facts)).toEqual({ error: 'There is already a Source called "rental income".' });
    so = run(so, { action: "so-source-retire", sourceId: "SRC-01" });
    expect(openSources(so)).toEqual([]);
    expect(so.sources).toHaveLength(1);
    so = run(so, { action: "so-source-retire", sourceId: "SRC-01", retired: false }, { action: "so-source-add", name: "Zakat pool" });
    expect(openSources(so).map((s) => s.id)).toEqual(["SRC-01", "SRC-02"]);
  });
});

describe("a Source order", () => {
  it("needs a name, a Source, a project, who the report goes to and a date", () => {
    const so = run(emptySourceOrders(), { action: "so-source-add", name: "General funds" });
    const ask = (over: Record<string, unknown>) => applySourceAction(so, { ...order, ...over }, officer, at, facts);
    expect(ask({ name: "" })).toEqual({ error: "Give the order a name." });
    expect(ask({ sourceId: "" })).toEqual({ error: "Choose the Source that pays for it." });
    expect(ask({ projectId: "nowhere" })).toEqual({ error: "Choose the project it is for." });
    expect(ask({ reportTo: "" })).toEqual({ error: "Say who the report goes to." });
    expect(ask({ date: "soon" })).toEqual({ error: "Give the date of the order as a day." });
  });

  it("is refused for a project that gifts already pay for", () => {
    const so = run(emptySourceOrders(), { action: "so-source-add", name: "General funds" });
    const r = applySourceAction(so, { ...order, projectId: "gift-wells" }, officer, at, facts);
    expect(r).toEqual({ error: "Gift wells is already paid for by gifts. A project has one origin: make a separate project for work paid from a Source." });
  });

  it("takes items with a price, remembers the price, and adds up", () => {
    const so = run(withOrder(), { action: "so-line-add", id: "SO-0001", itemId: "meal", itemName: "Cooked meal", qty: 3000, price: 250 }, { action: "so-line-add", id: "SO-0001", itemId: "pack", itemName: "Food pack", qty: 40, price: 6500.5 });
    expect(orderValue(so.orders[0]!)).toBe(3000 * 250 + 40 * 6500.5);
    expect(so.prices).toEqual({ meal: 250, pack: 6500.5 });
    expect(applySourceAction(so, { action: "so-line-add", id: "SO-0001", itemId: "meal", itemName: "Cooked meal", qty: 1, price: 1 }, officer, at, facts)).toMatchObject({ error: expect.stringContaining("already on this order") });
    expect(run(so, { action: "so-line-drop", id: "SO-0001", lineId: "L1" }).orders[0]!.lines.map((l) => l.id)).toEqual(["L2"]);
  });

  it("is approved by one manager, and approval releases one line a work order, under its project", () => {
    const so = run(withOrder(), { action: "so-line-add", id: "SO-0001", itemId: "meal", itemName: "Cooked meal", qty: 3000, price: 250 });
    expect(applySourceAction(so, { action: "so-approve", id: "SO-0001" }, officer, at, facts)).toEqual({ error: "Only a manager can approve a Source order." });
    expect(applySourceAction(withOrder(), { action: "so-approve", id: "SO-0001" }, manager, at, facts)).toEqual({ error: "Add at least one item before approving." });
    const r = applySourceAction(so, { action: "so-approve", id: "SO-0001" }, manager, at, facts);
    if (!r || "error" in r) throw new Error("expected approval");
    expect(r.value.orders[0]).toMatchObject({ status: "approved", approvedBy: "Sample Manager" });
    const line = r.release!.lines[0]!;
    expect(line).toMatchObject({ lineId: "SO-0001-L1", itemId: "meal", quantity: 3000, projectName: "Free meals", supporterId: "SRC-01", supporterName: "Management committee", supporterKind: "organisation", channel: "Source order", currency: "PKR", needsFeedback: true, source: "source-order" });
    expect(r.release!.extras["SO-0001-L1"]).toEqual({ sourceOrder: { id: "SO-0001", sourceId: "SRC-01" } });
    // An approved order is fixed.
    expect(applySourceAction(r.value, { action: "so-line-add", id: "SO-0001", itemId: "pack", qty: 1, price: 1 }, manager, at, facts)).toMatchObject({ error: expect.stringContaining("approved order is not changed") });
    expect(applySourceAction(r.value, { action: "so-approve", id: "SO-0001" }, manager, at, facts)).toEqual({ error: "This order is already approved." });
    expect(applySourceAction(r.value, { action: "so-remove", id: "SO-0001" }, manager, at, facts)).toMatchObject({ error: expect.stringContaining("stays on file") });
  });
});

describe("a standing programme: one order a month", () => {
  it("copies an approved order into next month's draft, once, and monthly support stays one plan", () => {
    let so = run(withOrder(), { action: "so-line-add", id: "SO-0001", itemId: "meal", itemName: "Cooked meal", qty: 3000, price: 250 }, { action: "so-line-add", id: "SO-0001", itemId: "orphan", itemName: "Orphan support", kind: "living", qty: 12, price: 9000 });
    expect(applySourceAction(so, { action: "so-copy", id: "SO-0001" }, officer, at, facts)).toMatchObject({ error: expect.stringContaining("Approve this order first") });
    so = run(so, { action: "so-approve", id: "SO-0001" }, { action: "so-copy", id: "SO-0001" });
    const next = so.orders[1]!;
    expect(next).toMatchObject({ id: "SO-0002", status: "draft", period: "2027-02", date: "2027-02-05", copiedFrom: "SO-0001", sourceId: "SRC-01", projectId: "free-meals" });
    expect(next.lines[1]).toMatchObject({ kind: "living", planId: "SO-0001-L2", month: 2 });
    expect(applySourceAction(so, { action: "so-copy", id: "SO-0001" }, officer, at, facts)).toEqual({ error: "Next month's order was already made from this one." });
    const r = applySourceAction(so, { action: "so-approve", id: "SO-0002" }, manager, at, facts);
    if (!r || "error" in r) throw new Error("expected approval");
    // The second month is the next payment of the same plan: a new line id, the same subscription.
    expect(r.release!.lines[1]).toMatchObject({ lineId: "SO-0002-L2", subscriptionId: "SO-0001-L2", instalmentNumber: "2", planPaid: 2, planNextDue: "2027-03-05" });
    expect(nextMonth("2027-12")).toBe("2028-01");
  });

  it("removes a draft, and only a draft", () => {
    const so = run(withOrder(), { action: "so-remove", id: "SO-0001" });
    expect(so.orders).toEqual([]);
    expect(so.counter).toBe(1); // the number is never given again
  });
});

describe("what pays for a project", () => {
  it("is read from its work orders, and a mix is said in words", () => {
    const gift = { status: "ready" }, funder = { status: "ready", proposal: { id: "P-0001" } }, own = { status: "ready", sourceOrder: { id: "SO-0001" } };
    expect(originLabel(originsOf([]))).toBe("");
    expect(originLabel(originsOf([own, own]))).toBe("Source");
    expect(originLabel(originsOf([funder]))).toBe("Funder");
    expect(originLabel(originsOf([gift, own]))).toBe("Mixed: Gifts and Source");
    expect(originsOf([{ status: "excluded" }, own])).toEqual(["source"]); // an excluded payment counts for nothing
    expect(sourceRefusal("Wells", ["source"])).toBe("");
  });
});

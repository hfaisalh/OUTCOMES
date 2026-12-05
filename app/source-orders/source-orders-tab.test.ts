/**
 * source-orders-tab.test.ts
 *
 * What it does: tests the two Source tabs of the Proposals page and the order window (DECISIONS 531), with invented names.
 * Who calls it: vitest. Depends on: source-orders-tab.ts, source-order-window.ts, app/proposals/proposals-page.ts and modules/39-source-orders.
 */

import { describe, expect, it } from "vitest";
import { applySourceAction, type SourceFacts } from "../../modules/39-source-orders/actions";
import { emptySourceOrders, type SourceOrders } from "../../modules/39-source-orders/types";
import { proposalsPage } from "../proposals/proposals-page";
import { proposalsUi } from "../proposals/proposals-ui";
import type { View } from "../shared/pages";
import { newSourceOrderHtml, sourceOrderWindowHtml } from "./source-order-window";
import { monthWords, sourceOrdersTab, sourcesTab } from "./source-orders-tab";

const facts: SourceFacts = { projectIds: new Set(["meals"]), refusal: () => "", projectName: () => "Free meals", currency: "PKR" };
const who = { name: "Sample Manager", canApprove: true };
function run(so: SourceOrders, ...bodies: Record<string, unknown>[]): SourceOrders { for (const b of bodies) { const r = applySourceAction(so, b, who, "2027-01-05T09:00:00.000Z", facts); if (!r || "error" in r) throw new Error("refused"); so = r.value; } return so; }
const sample = (): SourceOrders => run(emptySourceOrders(), { action: "so-source-add", name: "General <funds>" }, { action: "so-create", name: "Free meals", sourceId: "SRC-01", projectId: "meals", reportTo: "Management committee", date: "2027-01-05", period: "2027-01" }, { action: "so-line-add", id: "SO-0001", itemId: "meal", itemName: "Cooked meal", qty: 3000, price: 250 });
const view = (so: SourceOrders | null): View => ({ sourceOrders: so, giftProjects: [{ id: "meals", name: "Free meals", crmNames: [], partnerIds: [] }], workOrders: [], flaggedItems: [], message: "" }) as unknown as View;
const data = (so: SourceOrders, canApprove = true) => ({ orders: so, id: "SO-0001", projects: [{ id: "meals", name: "Free meals" }], items: [{ id: "meal", name: "Cooked meal" }, { id: "pack", name: "Food pack" }], canApprove, today: "2027-01-05", error: "" });

describe("the Source tabs of the Proposals page", () => {
  it("are shown to a signed-in organisation only", () => {
    proposalsUi.page = "source-orders";
    expect(proposalsPage(view(null))).not.toContain('data-page-tab="source-orders"');
    const html = proposalsPage(view(sample()));
    expect(html).toContain('data-page-tab="source-orders"');
    expect(html).toContain("New Source order");
    proposalsUi.page = "proposals";
  });
  it("list one row an order, with its Source, project, month, value and standing", () => {
    const html = sourceOrdersTab(view(sample()));
    expect(html).toContain("SO-0001");
    expect(html).toContain("General &lt;funds&gt;"); // a typed name never becomes HTML
    expect(html).toContain("Jan 2027");
    expect(html).toContain("750,000");
    expect(html).toContain("Draft");
    expect(monthWords("2027-12")).toBe("Dec 2027");
  });
  it("say what to do first when there is nothing yet", () => {
    expect(sourceOrdersTab(view(emptySourceOrders()))).toContain("No Sources yet");
    expect(sourcesTab(view(emptySourceOrders()))).toContain("Add the first one below");
  });
  it("list the Sources with how many orders each has, and retire, never remove", () => {
    const html = sourcesTab(view(run(sample(), { action: "so-source-add", name: "Zakat pool" }, { action: "so-source-retire", sourceId: "SRC-02" })));
    expect(html).toContain("Retired");
    expect(html).toContain("Bring back");
    expect(html).not.toContain(">Remove<");
  });
});

describe("the Source order window", () => {
  it("lets a draft be changed, and only a manager approve it", () => {
    const html = sourceOrderWindowHtml(data(sample()));
    expect(html).toContain('data-so-form="edit"');
    expect(html).toContain('data-so="approve"');
    expect(html).toContain("Food pack"); // an item not on the order yet is offered
    expect(html).not.toContain('<option value="meal"'); // one already on it is not
    expect(sourceOrderWindowHtml(data(sample(), false))).toContain("A manager approves this order.");
  });
  it("shows an approved order, fixed, with the next month one press away", () => {
    const approved = run(sample(), { action: "so-approve", id: "SO-0001" });
    const html = sourceOrderWindowHtml(data(approved));
    expect(html).not.toContain("data-so-form");
    expect(html).toContain("Copy for next month");
    expect(sourceOrderWindowHtml(data(run(approved, { action: "so-copy", id: "SO-0001" })))).toContain("Open next month's order (SO-0002)");
  });
  it("says what is missing before a new order can be raised", () => {
    expect(newSourceOrderHtml({ ...data(emptySourceOrders()), id: "" })).toContain("Add a Source first");
    expect(newSourceOrderHtml({ ...data(sample()), id: "", projects: [] })).toContain("Make the project first");
  });
});

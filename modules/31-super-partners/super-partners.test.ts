/**
 * super-partners.test.ts
 *
 * What it does: examples of super partners (DECISIONS 436): the links between organisations, what a super partner has waiting, the lines its work orders are made from, and the setup it inherits. Invented organisations, partners and gifts only.
 * Who calls it: npm test. Depends on: links.ts, handover.ts and inherit.ts.
 */

import { describe, expect, it } from "vitest";
import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { handoverLines, incomingOf, type Upstream } from "./handover.js";
import { inheritSetup, type SetupParts } from "./inherit.js";
import { acceptLink, addLink, emptyLinks, linkOfPartner, linksInto, linksOutOf, removeLink, requestsFor, setSeePartners, type Links, type SuperLink } from "./links.js";

const link = (links: Links, upOrg: string, partnerId: string, downOrg: string): Links => { const r = addLink(links, { upOrg, partnerId, downOrg, funderId: "FND-0001" }, "Pat", "2026-12-02T10:00:00Z"); if ("error" in r) throw new Error(r.error); return r.value; };
const refusal = (links: Links, upOrg: string, partnerId: string, downOrg: string): string => { const r = addLink(links, { upOrg, partnerId, downOrg, funderId: "FND-0001" }, "Pat", "2026-12-02T10:00:00Z"); return "error" in r ? r.error : ""; };

describe("links between organisations", () => {
  const one = link(emptyLinks(), "alpha", "p1", "beta");
  it("links a partner of one organisation to the organisation it runs, with partners unseen unless the platform says so", () => {
    expect(one.records[0]).toMatchObject({ id: "L1", upOrg: "alpha", partnerId: "p1", downOrg: "beta", seePartners: false, by: "Pat" });
    expect(linksInto(one, "beta").length).toBe(1);
    expect(linksOutOf(one, "alpha").length).toBe(1);
    expect(linksInto(one, "alpha")).toEqual([]);
  });
  it("lets a chain run on: the super partner can have a super partner of its own", () => {
    const two = link(one, "beta", "p9", "gamma");
    expect(two.records.map((l) => l.id)).toEqual(["L1", "L2"]);
  });
  it("refuses a circle, a partner linked twice, the same two organisations twice, and an organisation with itself", () => {
    const two = link(one, "beta", "p9", "gamma");
    expect(refusal(two, "gamma", "p2", "alpha")).toContain("circle");
    expect(refusal(one, "alpha", "p1", "gamma")).toBe("That partner is already linked to an organisation.");
    expect(refusal(one, "alpha", "p2", "beta")).toBe("Those two organisations are already linked.");
    expect(refusal(emptyLinks(), "alpha", "p1", "alpha")).toBe("An organisation cannot be its own super partner.");
    expect(refusal(emptyLinks(), "alpha", "", "beta")).toContain("Choose the partner");
  });
  it("hands nothing over while a link is only asked for, and becomes active when the organisation asked accepts (decision 437)", () => {
    const r = addLink(emptyLinks(), { upOrg: "alpha", partnerId: "p1", downOrg: "beta", funderId: "" }, "Ada", "2026-12-02T10:00:00Z", true);
    if ("error" in r) throw new Error(r.error);
    expect(linksInto(r.value, "beta")).toEqual([]);
    expect(requestsFor(r.value, "beta").map((l) => l.id)).toEqual(["L1"]);
    expect(linkOfPartner(r.value, "alpha", "p1")?.status).toBe("pending");
    const done = acceptLink(r.value, "L1", "FND-0003");
    expect("value" in done && linksInto(done.value, "beta")[0]).toMatchObject({ funderId: "FND-0003" });
    expect("value" in done && requestsFor(done.value, "beta")).toEqual([]);
    expect("error" in acceptLink(one, "L1", "FND-0001")).toBe(true); // already active
  });
  it("switches whether the funding organisation may see the partners, and removes a link", () => {
    const r = setSeePartners(one, "L1", true);
    expect("value" in r && r.value.records[0]?.seePartners).toBe(true);
    expect("error" in setSeePartners(one, "L9", true)).toBe(true);
    expect(removeLink(one, "L1").records).toEqual([]);
  });
});

// --- Invented gifts in the organisation that funds ---
const L: SuperLink = { id: "L1", upOrg: "alpha", partnerId: "p1", downOrg: "beta", funderId: "FND-0001", seePartners: false, at: "", by: "" };
const wo = (key: string, over: Partial<WorkOrder> = {}): WorkOrder => ({ key, lineId: key, transactionRef: "T", paidDate: "2026-11-01", supporterId: "D-77", supporterName: "Sample Supporter", group: "", itemId: "PUMP", itemName: "Small Pump", amount: 300, quantity: 1, intention: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", categoryId: "water", status: "ready", ...over } as WorkOrder);
const up: Upstream = {
  orgName: "Alpha Trust",
  assignments: [{ key: "a1", partnerId: "p1", itemId: "PUMP", parts: 2, batch: 3 }, { key: "sub:S1", partnerId: "p1", itemId: "ORPHAN", parts: 1, batch: 3 }, { key: "a2", partnerId: "p2", itemId: "PUMP", parts: 1, batch: 1 }],
  answers: [],
  workOrders: [wo("a1", { quantity: 2, tribute: "In memory of an invented grandmother" }), wo("a2"), wo("m1", { itemId: "ORPHAN", itemName: "Orphan Sponsorship", subscriptionId: "S1", instalmentNumber: "1", planStatus: "active", planPaid: 2, planNextDue: "2027-01-01" }), wo("m2", { itemId: "ORPHAN", itemName: "Orphan Sponsorship", subscriptionId: "S1", instalmentNumber: "2", planStatus: "active", planPaid: 2, planNextDue: "2027-01-01", paidDate: "2026-12-01" })],
};

describe("what a super partner has waiting", () => {
  it("lists only the gifts assigned to it, by batch, with what it needs to deliver and never the donor", () => {
    const [batch] = incomingOf(L, up);
    expect(batch).toMatchObject({ link: "L1", from: "Alpha Trust", batch: 3 });
    expect(batch?.gifts).toEqual([
      { key: "a1", itemId: "PUMP", itemName: "Small Pump", units: 2, recurring: false, payments: 1, tribute: "In memory of an invented grandmother", projectName: "", state: "waiting" },
      { key: "sub:S1", itemId: "ORPHAN", itemName: "Orphan Sponsorship", units: 1, recurring: true, payments: 2, tribute: "", projectName: "", state: "waiting" },
    ]);
    expect(JSON.stringify(incomingOf(L, up))).not.toMatch(/Sample Supporter|D-77/);
  });
  it("shows what was already answered, the latest answer winning", () => {
    const answered = incomingOf(L, { ...up, answers: [{ key: "a1", partnerId: "p1", answer: "rejected" }, { key: "a1", partnerId: "p1", answer: "confirmed" }] });
    expect(answered[0]?.gifts.map((g) => g.state)).toEqual(["confirmed", "waiting"]);
  });
});

describe("the lines a super partner's work orders are made from", () => {
  const h = handoverLines(L, up, ["a1", "sub:S1", "a2"], (item) => (item === "PUMP" ? 250 : undefined));
  it("makes one line a payment, keyed by the link and the payment, for the gifts of this super partner only", () => {
    expect(h.gifts).toBe(2);
    expect(h.lines.map((l) => l.lineId)).toEqual(["L1:a1", "L1:m1", "L1:m2"]);
  });
  it("names the funding organisation as the supporter, at the agreed rate, and never the donor", () => {
    expect(h.lines[0]).toMatchObject({ supporterId: "FND-0001", supporterName: "Alpha Trust", supporterKind: "organisation", amount: 250, lineTotal: 500, quantity: 2, tribute: "In memory of an invented grandmother", source: "super", orderNo: "L1-B3" });
    expect(h.lines[1]?.amount).toBe(0); // no rate recorded for this item
    expect(JSON.stringify(h.lines)).not.toMatch(/Sample Supporter|D-77/);
  });
  it("keeps a recurring gift as one plan with its status, paid count and next due date", () => {
    expect(h.lines[1]).toMatchObject({ subscriptionId: "L1:S1", instalmentNumber: "1", planStatus: "active", planPaid: 2, planNextDue: "2027-01-01" });
    expect(h.lines[2]?.subscriptionId).toBe("L1:S1");
  });
  it("ties every work order to the gift and the payment it came from", () => {
    expect(h.extras["L1:m2"]).toEqual({ upstream: { link: "L1", org: "alpha", gift: "sub:S1", key: "m2" } });
  });
});

describe("the setup a super partner inherits", () => {
  const cat = (id: string, frameworkId: string) => ({ id, name: id, keywords: [], frameworkId });
  const fw = (id: string) => ({ id, name: `Workflow ${id}` } as never);
  const upSetup = { categories: [cat("water", "wf-pump"), cat("orphans", "wf-orphan")], itemMap: { PUMP: "water", ORPHAN: "orphans" }, frameworks: [fw("wf-pump"), fw("wf-orphan")], itemUnits: { PUMP: 1 }, itemIcons: { PUMP: "pump" }, outcomeTypes: [{ id: "pump", frameworkIds: ["wf-pump"] }] };
  it("copies the category, the workflow, its outcome types and the item's own settings for the items handed over", () => {
    const r = inheritSetup<SetupParts>({ categories: [], itemMap: {} }, upSetup, ["PUMP"]);
    expect(r.value.itemMap).toEqual({ PUMP: "water" });
    expect(r.value.categories.map((c) => c.id)).toEqual(["water"]);
    expect(r.value.frameworks?.map((f) => f.id)).toEqual(["wf-pump"]);
    expect(r.value).toMatchObject({ itemUnits: { PUMP: 1 }, itemIcons: { PUMP: "pump" }, outcomeTypes: [{ id: "pump" }] });
    expect(r.added).toEqual(["category water", "workflow Workflow wf-pump", "item PUMP"]);
  });
  it("never changes what the super partner already has, so its own workflow stays its own", () => {
    const mine = { categories: [cat("wells", "wf-mine")], itemMap: { PUMP: "wells" }, frameworks: [fw("wf-mine")] };
    const r = inheritSetup(mine, upSetup, ["PUMP"]);
    expect(r.value.itemMap).toEqual({ PUMP: "wells" });
    expect(r.added).toEqual([]);
  });
  it("leaves an item that is not sorted where it comes from for a person to sort", () => {
    expect(inheritSetup<SetupParts>({ categories: [], itemMap: {} }, upSetup, ["GOAT"]).added).toEqual([]);
  });
});

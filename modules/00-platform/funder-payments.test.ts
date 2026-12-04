/**
 * funder-payments.test.ts
 *
 * What it does: tests the pick-up's step for funder payments (DECISIONS 505) end to end: a gift on a funder's price list makes no work order and waits; other gifts are untouched; with no funder tied to a price list nothing changes. Invented data only.
 * Who calls it: vitest. Depends on: pickup.ts, the sample feed and the sample proposals.
 */
import { describe, expect, it } from "vitest";
import { rowsReader, type CrmReporter } from "../01c-crm-connector/reader";
import { sampleRows } from "../01c-crm-connector/sample";
import { arrivalsOf } from "../29-proposals/arrivals";
import { sampleApproved, step } from "../29-proposals/sample";
import type { Proposals } from "../29-proposals/types";
import { runPickup } from "./pickup";
import { defaultConfig, memoryStore, type OrgConfig } from "./store";

const reporter: CrmReporter = { send: async () => undefined };
const funded = (): Proposals => step(sampleApproved(), { action: "prp-funder-edit", funderId: "FND-0001", name: "Sample Foundation", currency: "GBP", contacts: "", crmCatalogueId: "77" }).value;
const config = (proposals?: Proposals): OrgConfig => ({ ...defaultConfig(), itemMap: { I10: "orphan", I11: "water", I13: "hifz" }, crm: { kind: "api", baseUrl: "x", tokenEnv: "X" }, ...(proposals ? { proposals: proposals as OrgConfig["proposals"] } : {}) });
const run = async (c: OrgConfig, rows: Record<string, string>[], store = memoryStore(), at = "2026-12-04T09:00:00Z") => {
  if (!(await store.getConfig("o"))) await store.putConfig("o", c);
  await runPickup("o", { store, reader: rowsReader(rows), reporter, nowIso: at, complete: false });
  return { store, gifts: await store.listWorkOrders("o"), saved: (await store.getConfig("o"))!, review: await store.getReview("o") };
};
// the first sample gift that asks for feedback, put on price list 77
const feedbackRow = () => sampleRows().find((r) => r["item_feedback"] === "2")!;
const rowsWith = (list: string) => sampleRows().map((r) => (r["line_id"] === feedbackRow()["line_id"] ? { ...r, price_list_id: list } : { ...r, price_list_id: "1" }));

describe("funder payments at the pick-up", () => {
  it("changes nothing when no funder is tied to a price list", async () => {
    const plain = await run(config(), sampleRows());
    const listed = await run(config(sampleApproved()), rowsWith("77"));
    expect(listed.gifts.length).toBe(plain.gifts.length);
    expect(arrivalsOf(listed.saved.proposals as Proposals)).toEqual([]);
  });
  it("keeps a gift on a funder's price list out of the work and waiting, and leaves every other gift alone", async () => {
    const id = feedbackRow()["line_id"]!;
    const plain = await run(config(), sampleRows());
    const got = await run(config(funded()), rowsWith("77"));
    expect(got.gifts.some((w) => w.key === id)).toBe(false);
    expect(got.gifts.length).toBe(plain.gifts.length - 1);
    expect(arrivalsOf(got.saved.proposals as Proposals).map((a) => [a.id, a.funderId])).toEqual([[id, "FND-0001"]]);
    expect(got.gifts.every((w) => w.priceListId === "1")).toBe(true);
  });
  it("puts a gift moved to a funder's price list after it was in work in front of a person, unchanged", async () => {
    const id = feedbackRow()["line_id"]!;
    const first = await run(config(funded()), rowsWith("1"));
    const then = await run(config(funded()), rowsWith("77"), first.store, "2026-12-05T09:00:00Z");
    expect(then.gifts.find((w) => w.key === id)?.status).toBe(first.gifts.find((w) => w.key === id)?.status);
    expect(then.review.find((r) => r.key === id)?.message).toContain("moved in the CRM to the price list of the funder Sample Foundation");
    expect(arrivalsOf(then.saved.proposals as Proposals)).toEqual([]);
  });
  it("notes the price list an ordinary gift was moved from", async () => {
    const id = feedbackRow()["line_id"]!;
    const first = await run(config(), rowsWith("1"));
    const then = await run(config(), rowsWith("5"), first.store, "2026-12-05T09:00:00Z");
    expect([then.gifts.find((w) => w.key === id)?.priceListId, then.gifts.find((w) => w.key === id)?.priceListWas]).toEqual(["5", "1"]);
  });
});

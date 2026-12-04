/**
 * site-lock.test.ts
 *
 * What it does: shows the site lock (DECISIONS 500): an organisation that takes only some of the CRM's sites leaves the other sites' lines out,
 * through the feed and through a whole pick-up. Invented data only.
 * Who calls it: vitest. Depends on: site-lock.ts, feed.ts, no-longer-paid.ts and the pick-up (modules/00-platform/pickup.ts).
 */
import { describe, expect, it } from "vitest";
import { runPickup } from "../00-platform/pickup";
import { defaultConfig, memoryStore } from "../00-platform/store";
import { MWF_CRM_CONFIG, readFeed } from "./feed";
import { noLongerPaid } from "./no-longer-paid";
import { rowsReader } from "./reader";
import { cleanSites, otherSitesNote, takesSite } from "./site-lock";
import type { WorkOrder } from "./work-orders";

const row = (lineId: string, site: string): Record<string, string> => ({ line_id: lineId, transaction_ref: `SITEA-${lineId}`, status: "paid", paid_at: "2026-08-26 10:00:00", supporter_id: "D1", supporter_name: "Sample Person", item_id: "53", item_name: "Orphan Sponsorship", item_feedback: "2", is_recurring: "0", amount: "35", quantity: "1", site });
const rows = [row("1", "GB"), row("2", "US"), row("3", "gb"), row("4", ""), row("5", "US")];

describe("the sites an organisation takes", () => {
  it("are typed as codes in any case, with UK read as GB, and anything that is not a code dropped", () => {
    expect(cleanSites(" uk, us  NO; g-b, US ")).toEqual(["GB", "US", "NO"]);
    expect(cleanSites("")).toEqual([]);
  });
  it("with no list every site is taken; with a list only those, and a line that does not say its site is left out", () => {
    expect([takesSite(undefined, "US"), takesSite([], ""), takesSite(["GB"], "gb"), takesSite(["GB"], "US"), takesSite(["GB"], "")]).toEqual([true, true, true, false, false]);
  });
});

describe("a feed that carries every country's gifts", () => {
  it("gives a UK organisation only the UK lines, and says why the others were left out", () => {
    const feed = readFeed(rows, { ...MWF_CRM_CONFIG, sites: ["GB"] });
    expect(feed.lines.map((l) => l.lineId)).toEqual(["1", "3"]);
    expect(feed.skipped.map((s) => [s.lineId, s.reason])).toEqual([["2", "other_site"], ["4", "other_site"], ["5", "other_site"]]);
  });
  it("is read whole by an organisation with no lock, as before", () => {
    expect(readFeed(rows, MWF_CRM_CONFIG).lines).toHaveLength(5);
  });
  it("is summed up in one sentence, by site", () => {
    expect(otherSitesNote(["GB"], rows.map((r) => (r["site"] ?? "").toUpperCase()))).toBe("3 lines were left out because this organisation takes only GB (US 2, no site given 1).");
    expect(otherSitesNote([], ["US"])).toBe("");
  });
  it("puts a gift already held from another site in front of a person, and never removes it", () => {
    const held = [{ key: "2", lineId: "2", status: "ready" }] as WorkOrder[];
    const asks = noLongerPaid(readFeed(rows, { ...MWF_CRM_CONFIG, sites: ["GB"] }).skipped, held);
    expect(asks.map((a) => a.key)).toEqual(["2"]);
    expect(asks[0]!.message).toContain("a site this organisation does not take");
  });
});

describe("a pick-up for an organisation with a site lock", () => {
  it("makes work orders only for its own sites, whichever route the lines came by, and tells the person the count", async () => {
    const store = memoryStore();
    await store.putConfig("uk", { ...defaultConfig(), orgProfile: { country: "United Kingdom", currency: "GBP", sites: "GB" } });
    const run = await runPickup("uk", { store, reader: rowsReader(rows), reporter: { send: async () => undefined }, nowIso: "2026-12-04T09:00:00Z" });
    expect((await store.listWorkOrders("uk")).map((w) => [w.lineId, w.site])).toEqual([["1", "GB"], ["3", "GB"]]);
    expect(run.issues.join(" ")).toContain("3 lines were left out because this organisation takes only GB");
  });
});

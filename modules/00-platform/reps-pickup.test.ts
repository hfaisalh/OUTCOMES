/**
 * reps-pickup.test.ts
 *
 * What it does: tests that a pick-up fills the rep register from the gifts that name a rep by contact ID, and leaves it empty when none do (DECISIONS 504). Invented reps only.
 * Who calls it: vitest. Depends on: pickup.ts, the sample feed and modules/34-reps/reps.ts.
 */
import { describe, expect, it } from "vitest";
import { rowsReader, type CrmReporter } from "../01c-crm-connector/reader";
import { sampleRows } from "../01c-crm-connector/sample";
import { runPickup } from "./pickup";
import { defaultConfig, memoryStore, type OrgConfig } from "./store";

const reporter: CrmReporter = { send: async () => undefined };
const config = (): OrgConfig => ({ ...defaultConfig(), itemMap: { I10: "orphan", I11: "water", I13: "hifz" }, crm: { kind: "api", baseUrl: "x", tokenEnv: "X" } });
const run = async (rows: Record<string, string>[]) => {
  const store = memoryStore();
  await store.putConfig("o", config());
  await runPickup("o", { store, reader: rowsReader(rows), reporter, nowIso: "2026-12-04T09:00:00Z" });
  return { reps: (await store.getConfig("o"))!.reps, gifts: await store.listWorkOrders("o") };
};

describe("the rep register at the pick-up", () => {
  it("stays empty when no gift names a rep, as with the CRM today", async () => {
    const got = await run(sampleRows());
    expect(got.reps).toBeUndefined();
    expect(got.gifts.some((w) => w.repId !== undefined)).toBe(false);
  });
  it("adds each rep once, as Trusted, and puts the rep on the gift", async () => {
    const rows = sampleRows().map((r, i) => (i < 3 ? { ...r, rep_id: "C-101", rep_name: "Amina Sample" } : r));
    const got = await run(rows);
    expect(got.reps).toEqual([{ id: "C-101", name: "Amina Sample", standing: "trusted", firstSeen: "2026-12-04" }]);
    for (const w of got.gifts.filter((g) => g.repId)) expect([w.repId, w.repName, w.heldByRep]).toEqual(["C-101", "Amina Sample", undefined]);
  });
});

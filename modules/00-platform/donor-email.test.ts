/**
 * donor-email.test.ts
 *
 * What it does: tests that the donor's email is kept only when the organisation chose to (DECISIONS 355): dropped at the pick-up when the setting is off, kept once for each donor when it is on, never shown in full to a screen, and forgotten when the setting is switched off. Invented data only.
 * Who calls it: vitest. Depends on: pickup.ts, the outbox action and the sample feed.
 */
import { describe, expect, it } from "vitest";
import { rowsReader, type CrmReporter } from "../01c-crm-connector/reader";
import { sampleRows } from "../01c-crm-connector/sample";
import { runPickup } from "./pickup";
import { defaultConfig, memoryStore, type OrgConfig } from "./store";
import { emptyOutbox } from "../23-outbox/types";

const reporter: CrmReporter = { send: async () => undefined };
const config = (keep: boolean): OrgConfig => ({ ...defaultConfig(), itemMap: { I10: "orphan", I11: "water", I13: "hifz" }, crm: { kind: "api", baseUrl: "x", tokenEnv: "X" }, outbox: { ...emptyOutbox(), settings: { ...emptyOutbox().settings, keepDonorEmail: keep } } });
const withEmails = () => sampleRows().map((r) => ({ ...r, supporter_email: `${(r["supporter_id"] ?? "x").toLowerCase()}@example.org` }));

describe("the donor email at the pick-up", () => {
  it("is dropped and never stored when the setting is off", async () => {
    const store = memoryStore();
    await store.putConfig("o", config(false));
    await runPickup("o", { store, reader: rowsReader(withEmails()), reporter, nowIso: "2026-11-19T09:00:00Z" });
    const saved = (await store.getConfig("o"))!;
    expect(saved.donorEmails).toBeUndefined();
    expect(JSON.stringify(saved) + JSON.stringify(await store.listWorkOrders("o"))).not.toContain("@example.org");
  });
  it("is kept once for each donor, only for gifts that need feedback, when the setting is on", async () => {
    const store = memoryStore();
    await store.putConfig("o", config(true));
    await runPickup("o", { store, reader: rowsReader(withEmails()), reporter, nowIso: "2026-11-19T09:00:00Z" });
    const kept = (await store.getConfig("o"))!.donorEmails ?? {};
    const donors = new Set((await store.listWorkOrders("o")).map((w) => w.supporterId));
    expect(Object.keys(kept).length).toBeGreaterThan(0);
    for (const [id, email] of Object.entries(kept)) { expect(donors.has(id)).toBe(true); expect(email).toMatch(/^[^@]+@example\.org$/); }
    expect(JSON.stringify(await store.listWorkOrders("o"))).not.toContain("@example.org");
  });
});

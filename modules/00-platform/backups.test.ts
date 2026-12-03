/**
 * backups.test.ts
 *
 * What it does: shows backups being made by hand and by the nightly job, and how many are kept (DECISIONS 470). Invented organisations only.
 * Who calls it: vitest. Depends on: backups.ts and the memory store.
 */
import { describe, expect, it } from "vitest";
import { KEEP, tooSoon, withBackups } from "./backups";
import { json, type Deps, type HttpRequest } from "./http";
import { memoryStore, defaultConfig } from "./store";

// --- A pretend server ---
const NOW = Date.parse("2026-12-03T22:00:00Z");
function world() {
  let now = NOW;
  const store = memoryStore();
  const d = { store, secrets: { launch: "l", session: "s", cron: "c" }, nowMs: () => now, newId: () => "id", connector: () => null, storage: "memory" } as unknown as Deps;
  return { store, d, later: (ms: number) => { now += ms; } };
}
const cron: HttpRequest = { method: "GET", query: {}, headers: { authorization: "Bearer c" } };
const pickupOk = async () => json(200, { results: [] });

// --- Examples ---
describe("the nightly job", () => {
  it("backs up every organisation after the pick-up, and never the platform's own place", async () => {
    const w = world();
    await w.store.putConfig("alpha", defaultConfig());
    await w.store.putConfig("beta", defaultConfig());
    await w.store.putConfig("_platform", defaultConfig());
    const res = await withBackups(pickupOk)(cron, w.d);
    expect((res.body as { backups: unknown }).backups).toEqual([{ org: "alpha", ok: true }, { org: "beta", ok: true }]);
    expect((await w.store.listBackups("alpha"))[0]).toMatchObject({ kind: "auto", by: "Nightly backup" });
    expect(await w.store.listBackups("_platform")).toEqual([]);
  });
  it("does nothing when the pick-up itself was refused", async () => {
    const w = world();
    await w.store.putConfig("alpha", defaultConfig());
    await withBackups(async () => json(401, { error: "Not allowed." }))(cron, w.d);
    expect(await w.store.listBackups("alpha")).toEqual([]);
  });
});

describe("how many are kept", () => {
  it("is the last seven nightly ones and the last five made by hand, each counted on its own", async () => {
    const w = world();
    await w.store.putConfig("alpha", defaultConfig());
    for (let i = 0; i < 9; i++) await w.store.addBackup("alpha", new Date(NOW + i * 86_400_000).toISOString(), "auto", "Nightly backup", KEEP);
    for (let i = 0; i < 6; i++) await w.store.addBackup("alpha", new Date(NOW + i * 3_600_000).toISOString(), "manual", "Sample Person", KEEP);
    const list = await w.store.listBackups("alpha");
    expect([list.filter((b) => b.kind === "auto").length, list.filter((b) => b.kind === "manual").length]).toEqual([7, 5]);
  });
});

describe("making one by hand", () => {
  it("is not allowed within a minute of the last hand-made one, so the list cannot be filled by mistake", () => {
    const list = [{ id: "1", at: new Date(NOW).toISOString(), kind: "manual" as const, by: "Sample Person", bytes: 10, gifts: 0 }];
    expect([tooSoon(list, NOW + 30_000), tooSoon(list, NOW + 61_000)]).toEqual([true, false]);
    expect(tooSoon([{ ...list[0]!, kind: "auto" }], NOW + 1_000)).toBe(false); // a nightly one never stops a hand-made one
  });
  it("needs a signed-in person who may change settings", async () => {
    const w = world();
    const res = await withBackups(pickupOk)({ method: "POST", query: {}, headers: {}, body: { action: "backup-now" } }, w.d);
    expect(res.status).toBe(401);
  });
});

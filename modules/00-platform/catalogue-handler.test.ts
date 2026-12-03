/**
 * catalogue-handler.test.ts
 *
 * What it does: shows that a catalogue can be kept on its own before any gift (DECISIONS 450): it is saved, no work order or audit is made, and the usual guards hold. Invented items.
 * Who calls it: vitest.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { handleImportOrCatalogue } from "./catalogue-handler";
import { handleLaunch, type Deps, type HttpRequest } from "./handlers";
import { signToken, type Claims } from "./launch-token";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = 1_800_000_000_000;
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
async function signIn(d: Deps, over: Partial<Claims> = {}): Promise<string> {
  const claims: Claims = { typ: "launch", jti: `L${++n}`, sub: "u1", name: "Sample User", org: "sample", perms: Object.values(P), iat: NOW_MS / 1000, exp: NOW_MS / 1000 + 60, ...over };
  const r = await handleLaunch(req({ query: { token: signToken(SECRETS.launch, claims) } }), d);
  return (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
}
const CATALOGUE = [{ id: "S-1", name: "Small Pump", feedback: true }, { id: "G-1", name: "General Donation" }];
const post = (cookie: string, body: unknown): HttpRequest => req({ method: "POST", headers: { cookie }, body });

let d: Deps;
beforeEach(() => { d = deps(); });

describe("keeping the catalogue on its own", () => {
  it("saves the items and makes no work order and no audit", async () => {
    const cookie = await signIn(d);
    const r = await handleImportOrCatalogue(post(cookie, { catalogueOnly: true, catalogue: CATALOGUE }), d);
    expect([r.status, r.body]).toEqual([200, { ok: true, items: 2, feedback: 1 }]);
    const c = await d.store.getConfig("sample");
    expect([c?.itemCatalogue, c?.crm.kind]).toEqual([CATALOGUE, "upload"]);
    expect([(await d.store.listWorkOrders("sample")).length, (await d.store.listAudits("sample")).length]).toEqual([0, 0]);
  });
  it("refuses an empty catalogue and a person without the settings permission, and leaves a direct CRM connection as it is (DECISIONS 459)", async () => {
    const cookie = await signIn(d);
    expect((await handleImportOrCatalogue(post(cookie, { catalogueOnly: true, catalogue: [] }), d)).status).toBe(400);
    expect((await handleImportOrCatalogue(post(await signIn(d, { perms: [P.access] }), { catalogueOnly: true, catalogue: CATALOGUE }), d)).status).toBe(403);
    await d.store.putConfig("sample", { ...defaultConfig(), crm: { kind: "demo" } });
    expect((await handleImportOrCatalogue(post(cookie, { catalogueOnly: true, catalogue: CATALOGUE }), d)).status).toBe(200);
    const c = await d.store.getConfig("sample");
    expect([c?.crm.kind, c?.itemCatalogue?.length]).toEqual(["demo", 2]); // still reads its CRM; the items are kept beside it
  });
  it("passes any other upload to the usual import", async () => {
    const r = await handleImportOrCatalogue(post(await signIn(d), { columns: ["email"], rows: [["a"]] }), d);
    expect(r.status).toBe(400); // the import's own check answered
  });
});

/**
 * shared-crm.test.ts
 *
 * What it does: shows the shared CRM connection (DECISIONS 502): one connection typed once in an internal organisation, shared, and read by
 * other internal organisations with no key typed again, each only with its own site lock. Invented addresses and keys only.
 * Who calls it: vitest. Depends on: shared-crm.ts, crm-connection.ts and store.ts.
 */
import { describe, expect, it } from "vitest";
import { addProject } from "../06-projects/structure";
import type { Deps, HttpRequest } from "./handlers";
import { pickupOne } from "./pickup-one";
import { handleSignIn } from "./signin-handler";
import { connectionView, crmConnectionRequest, type ConnectionDeps } from "./crm-connection";
import { hashPassword, PLATFORM_ORG } from "./logins";
import { sharedBlock, withShared } from "./shared-crm";
import { defaultConfig, memoryStore, type OrgConfig } from "./store";

// --- A pretend store of several organisations ---
const KEYS = { baseUrl: "https://crm.example.org/api/outcomes/v1", token: "sample-read-key-0000000001", reportToken: "sample-report-key-0000000002" };
const UK = { country: "United Kingdom", currency: "GBP", sites: "GB" }, US = { country: "United States", currency: "USD", sites: "US" };
function world(orgs: Record<string, Partial<OrgConfig>>) {
  const saved = new Map<string, OrgConfig>(Object.entries({ [PLATFORM_ORG]: {}, ...orgs }).map(([id, c]) => [id, { ...defaultConfig(), ...c }]));
  const forgotten: string[] = [];
  const d: ConnectionDeps = { getConfig: async (o) => saved.get(o) ?? null, putConfig: async (o, c) => void saved.set(o, c), test: (c) => (c.crm.kind === "api" ? Promise.resolve({ ok: true, checks: [{ name: c.crm.baseUrl, ok: true, detail: "" }] }) : null), secret: "the-servers-secret", forgetLastRead: async (o) => void forgotten.push(o) };
  const ask = (org: string, action: string, body: unknown = {}, platform = true) => crmConnectionRequest(action, body, { org, platform }, d);
  return { d, ask, of: (o: string) => saved.get(o)!, forgotten };
}
const twoOffices = async () => {
  const w = world({ uk: { orgRelation: "internal", orgProfile: UK }, usa: { orgRelation: "internal", orgProfile: US }, other: { orgProfile: UK } });
  await w.ask("uk", "crm-connect", KEYS);
  return w;
};

describe("sharing one connection", () => {
  it("copies an internal organisation's connection to the platform's place, with its keys still locked", async () => {
    const w = await twoOffices();
    expect((await w.ask("uk", "crm-share")).status).toBe(200);
    expect(w.of(PLATFORM_ORG).crm).toEqual(w.of("uk").crm);
    expect(JSON.stringify(w.of(PLATFORM_ORG).crm)).not.toContain("sample-read-key");
  });
  it("is refused for an external organisation, for one with no connection, and for anyone but a platform administrator", async () => {
    const w = await twoOffices();
    await w.ask("other", "crm-connect", KEYS);
    expect([(await w.ask("other", "crm-share")).status, (await w.ask("usa", "crm-share")).status, (await w.ask("uk", "crm-share", {}, false)).status]).toEqual([400, 409, 403]);
    expect(w.of(PLATFORM_ORG).crm.kind).toBe("none");
  });
});

describe("an internal organisation using the shared connection", () => {
  it("is set with one request and no key, holds only the word shared, and reads everything from the start", async () => {
    const w = await twoOffices();
    await w.ask("uk", "crm-share");
    const r = await w.ask("usa", "crm-connect", { shared: true });
    expect([r.status, w.of("usa").crm]).toEqual([200, { kind: "shared" }]);
    expect(w.forgotten).toContain("usa");
    expect(connectionView(w.of("usa"))).toEqual({ baseUrl: "", hasRead: true, hasReport: false, shared: true });
    expect(JSON.stringify(r.body)).not.toContain("crm.example.org"); // the address is not sent to the organisation's page either
  });
  it("connects with the shared address and keys, which are never saved on it", async () => {
    const w = await twoOffices();
    await w.ask("uk", "crm-share");
    await w.ask("usa", "crm-connect", { shared: true });
    const used = withShared(w.of("usa"), w.of(PLATFORM_ORG));
    expect(used.crm).toEqual(w.of("uk").crm);
    expect(used.orgProfile?.sites).toBe("US"); // its own site lock goes with it
    expect(((await w.ask("usa", "crm-test")).body as { ok: boolean }).ok).toBe(true);
    expect(w.of("usa").crm).toEqual({ kind: "shared" });
  });
  it("is refused when no connection is shared yet, and for an external organisation", async () => {
    const w = await twoOffices();
    expect((await w.ask("usa", "crm-connect", { shared: true })).status).toBe(400);
    await w.ask("uk", "crm-share");
    expect((await w.ask("other", "crm-connect", { shared: true })).status).toBe(400);
  });
  it("reads nothing until its site lock is set, and stops at once if it is made external", async () => {
    const w = await twoOffices();
    await w.ask("uk", "crm-share");
    const noSites: OrgConfig = { ...w.of("usa"), crm: { kind: "shared" }, orgProfile: { country: "United States", currency: "USD" } };
    expect(sharedBlock(noSites, w.of(PLATFORM_ORG))).toContain("Set the CRM sites this organisation takes first");
    expect(withShared(noSites, w.of(PLATFORM_ORG)).crm).toEqual({ kind: "none" });
    const madeExternal: OrgConfig = { ...w.of("usa"), crm: { kind: "shared" }, orgRelation: "external" };
    expect(sharedBlock(madeExternal, w.of(PLATFORM_ORG))).toContain("Only an internal organisation");
    expect(withShared(madeExternal, w.of(PLATFORM_ORG)).crm).toEqual({ kind: "none" });
  });
  it("goes back to uploaded files with an empty address, leaving the shared connection as it was", async () => {
    const w = await twoOffices();
    await w.ask("uk", "crm-share");
    await w.ask("usa", "crm-connect", { shared: true });
    await w.ask("usa", "crm-connect", { baseUrl: "" });
    expect([w.of("usa").crm.kind, w.of(PLATFORM_ORG).crm.kind]).toEqual(["upload", "api"]);
  });
});

// --- Made already connected, through the real request ---

describe("a sister office made from a partner's profile", () => {
  const PASS = "a-long-invented-password";
  const post = (body: unknown, cookie = ""): HttpRequest => ({ method: "POST", query: {}, headers: cookie ? { cookie } : {}, body });
  const row = (lineId: string, site: string): Record<string, string> => ({ line_id: lineId, transaction_ref: `SITEA-${lineId}`, status: "paid", paid_at: "2026-08-26 10:00:00", supporter_id: "D1", supporter_name: "Sample Person", item_id: "53", item_name: "Orphan Sponsorship", item_feedback: "2", is_recurring: "0", amount: "35", quantity: "1", site });
  it("reads the shared connection from the start with no key typed, and takes only its own site", async () => {
    let n = 0;
    const asked: string[] = [];
    const d: Deps = { store: memoryStore(), secrets: { launch: "l", session: "s", cron: "c" }, nowMs: () => 1_800_000_000_000, newId: () => `id${++n}`, storage: "memory", demoLogin: false,
      connector: (c) => (c.crm.kind === "api" ? { reader: { readFeed: async () => { asked.push(c.crm.kind === "api" ? c.crm.baseUrl : ""); return [row("1", "GB"), row("2", "US"), row("3", "US")]; } }, reporter: { send: async () => undefined } } : null) };
    const login = (email: string, role: string, over: Record<string, unknown> = {}) => ({ email, name: email.split("@")[0], role, hash: hashPassword(PASS), ...over });
    await d.store.putConfig(PLATFORM_ORG, { ...defaultConfig(), crm: { kind: "api", baseUrl: "https://crm.example.org/api/outcomes/v1", tokenEnv: "X" } });
    await d.store.putConfig("uk", { ...defaultConfig(), orgName: "UK Office", orgKind: "test", orgRelation: "internal", projects: addProject([], "Sister Office USA").value.map((p) => ({ ...p, id: "p1" })),
      logins: [login("ada@uk.example", "admin"), login("sam@usa.example", "partner", { partnerId: "p1", access: "admin" })] } as never);
    const cookie = ((await handleSignIn(post({ email: "ada@uk.example", password: PASS }), d)).headers?.["set-cookie"] ?? "").split(";")[0] as string;
    expect((await handleSignIn(post({ action: "super-make", partnerId: "p1", relation: "internal", sites: "us" }, cookie), d)).status).toBe(200);
    const id = (await d.store.listOrgs()).find((o) => o !== "uk" && o !== PLATFORM_ORG)!;
    expect(await d.store.getConfig(id)).toMatchObject({ orgRelation: "internal", crm: { kind: "shared" }, orgProfile: { sites: "US" } });
    const run = await pickupOne(id, d);
    expect([run.ok, asked]).toEqual([true, ["https://crm.example.org/api/outcomes/v1"]]);
    expect((await d.store.listWorkOrders(id)).map((w) => [w.lineId, w.site])).toEqual([["2", "US"], ["3", "US"]]);
  });
});


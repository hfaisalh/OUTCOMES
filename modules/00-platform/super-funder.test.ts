/**
 * super-funder.test.ts
 *
 * What it does: shows a funder being given its own organisation from its profile (DECISIONS 503): the organisation is made with its
 * administrator and with us as its partner, it becomes linked to the funder we already hold, and the gifts it assigns to us arrive as
 * its batches. Invented organisations and people only.
 * Who calls it: vitest. Depends on: signin-handler.ts and handlers.ts (the real addresses) and the memory store.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { addFunder } from "../29-proposals/funders";
import { emptyProposals, type Proposals } from "../29-proposals/types";
import { handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { hashPassword, PLATFORM_ORG } from "./logins";
import { handleSignIn } from "./signin-handler";
import { defaultConfig, memoryStore } from "./store";

const PASS = "a-long-invented-password";
let n = 0, d: Deps, funderId = "";
const post = (body: unknown, cookie = ""): HttpRequest => ({ method: "POST", query: {}, headers: cookie ? { cookie } : {}, body });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
const signIn = async (email: string): Promise<string> => cookieOf(await handleSignIn(post({ email, password: PASS }), d));
const login = (email: string, role: string) => ({ email, name: email.split("@")[0], role, hash: hashPassword(PASS) });
const admin = { name: "Sam Sample", email: "sam@sister.example", password: "another-long-password" };
const make = async (over: Record<string, unknown> = {}) => handleSignIn(post({ action: "super-make-funder", funderId, admin, ...over }, await signIn("ada@uk.example")), d);
type Reply = { incoming?: { from: string; gifts: { key: string }[] }[]; links?: { funders?: { funderId: string; org: string; name: string }[] } };
const read = async (cookie: string) => (await handleOutcomes({ method: "GET", query: {}, headers: { cookie } }, d)).body as Reply;
const madeOrg = async (): Promise<string> => (await d.store.listOrgs()).find((o) => o !== "uk" && o !== PLATFORM_ORG)!;
const wo = (key: string) => ({ key, lineId: key, transactionRef: "T", paidDate: "2026-11-01", supporterId: "D-77", supporterName: "Sample Supporter", group: "", itemId: "PUMP", itemName: "Small Pump", amount: 300, quantity: 1, intention: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", categoryId: "water", status: "ready" });

beforeEach(async () => {
  d = { store: memoryStore(), secrets: { launch: "l", session: "s", cron: "c" }, nowMs: () => 1_800_000_000_000, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false };
  await d.store.putConfig(PLATFORM_ORG, { ...defaultConfig(), logins: [login("pat@platform.example", "platform")] } as never);
  const f = addFunder(emptyProposals(), { name: "Sister Office USA", currency: "USD" });
  if ("error" in f) throw new Error(f.error);
  funderId = f.value.id;
  await d.store.putConfig("uk", { ...defaultConfig(), orgName: "UK Office", orgKind: "test", proposals: f.value.proposals, logins: [login("ada@uk.example", "admin")] } as never);
});

describe("giving a funder its own organisation", () => {
  it("makes the organisation with its administrator and with us as its one partner, linked to the funder we already hold", async () => {
    const r = await make();
    expect(r.status).toBe(200);
    const id = await madeOrg(), made = await d.store.getConfig(id);
    expect(made).toMatchObject({ orgName: "Sister Office USA", orgKind: "test", orgRelation: "external", crm: { kind: "upload" }, orgProfile: { currency: "USD" } });
    expect(made?.projects?.map((p) => p.name)).toEqual(["UK Office"]);
    expect(made?.logins?.map((l) => [l.email, l.role, l.mustChange])).toEqual([["sam@sister.example", "admin", true]]);
    expect((await d.store.getConfig(PLATFORM_ORG))?.links?.records.map((l) => [l.upOrg, l.downOrg, l.funderId])).toEqual([[id, "uk", funderId]]);
    expect(((await d.store.getConfig("uk"))?.proposals as Proposals).funders).toHaveLength(1); // our funder is untouched, and no second one is made
    expect((await read(await signIn("ada@uk.example"))).links?.funders).toEqual([{ funderId, org: id, name: "Sister Office USA" }]);
  });
  it("hands us the gifts it assigns to us, as its batches, with nothing about its donors", async () => {
    await make();
    const id = await madeOrg(), cfg = (await d.store.getConfig(id))!;
    await d.store.putConfig(id, { ...cfg, assignments: { records: [{ key: "g1", partnerId: cfg.projects![0]!.id, giftProjectId: "", itemId: "PUMP", parts: 1, how: "manual", at: "2026-11-02T10:00:00Z", batch: 1 }], counter: 1 } } as never);
    await d.store.saveWorkOrders(id, [wo("g1")] as never);
    const seen = await read(await signIn("ada@uk.example"));
    expect(seen.incoming?.map((b) => [b.from, b.gifts.map((g) => g.key)])).toEqual([["Sister Office USA", ["g1"]]]);
    expect(JSON.stringify(seen.incoming)).not.toMatch(/Sample Supporter|D-77/);
  });
  it("is refused twice for one funder, without an administrator, with a short password, and as Internal from an organisation that is not internal", async () => {
    expect([(await make({ admin: undefined })).status, (await make({ admin: { ...admin, password: "short" } })).status, (await make({ relation: "internal" })).status]).toEqual([400, 400, 400]);
    expect(await madeOrg()).toBeUndefined();
    expect((await make()).status).toBe(200);
    expect(((await make({ admin: { ...admin, email: "tom@sister.example" } })).body as { error: string }).error).toBe("That funder already has its own organisation.");
  });
  it("made Internal with its sites by an internal organisation, it reads the shared connection from the start", async () => {
    await d.store.putConfig("uk", { ...(await d.store.getConfig("uk"))!, orgRelation: "internal" });
    await d.store.putConfig(PLATFORM_ORG, { ...(await d.store.getConfig(PLATFORM_ORG))!, crm: { kind: "api", baseUrl: "https://crm.example.org/api/outcomes/v1", tokenEnv: "X" } });
    expect((await make({ relation: "internal", sites: "us", orgName: "MWF USA" })).status).toBe(200);
    expect(await d.store.getConfig(await madeOrg())).toMatchObject({ orgName: "MWF USA", orgRelation: "internal", crm: { kind: "shared" }, orgProfile: { currency: "USD", sites: "US" } });
  });
});

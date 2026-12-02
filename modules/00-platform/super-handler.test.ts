/**
 * super-handler.test.ts
 *
 * What it does: tests super partners on the server (DECISIONS 436): the platform administrator links two organisations, the super partner's organisation sees what was sent to it, accepts or refuses, and the work orders appear in its own Gifts while the answer lands in the organisation that funds it. Invented organisations, partners, donors and gifts only.
 * Who calls it: vitest. Depends on: signin-handler.ts and handlers.ts (the real addresses) and the memory store.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { hashPassword } from "./logins";
import { handleSignIn } from "./signin-handler";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => 1_800_000_000_000, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const post = (body: unknown, cookie = ""): HttpRequest => ({ method: "POST", query: {}, headers: cookie ? { cookie } : {}, body });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
const PASS = "a-long-invented-password";

let d: Deps;
const signIn = async (email: string): Promise<string> => cookieOf(await handleSignIn(post({ email, password: PASS }), d));
const platform = async (): Promise<string> => cookieOf(await handleSignIn(post({ action: "switch-org", org: "_platform" }, await signIn("pat@platform.org")), d));
const read = async (cookie: string) => (await handleOutcomes({ method: "GET", query: {}, headers: { cookie } }, d)).body as { incoming?: { link: string; from: string; batch: number; gifts: { key: string; state: string }[] }[] };
const act = (cookie: string, body: unknown) => handleOutcomes({ method: "POST", query: {}, headers: { cookie }, body }, d);
const link = async (over: Record<string, unknown> = {}) => handleSignIn(post({ action: "platform-link-add", upOrg: "alpha", partnerId: "p1", downOrg: "beta", ...over }, await platform()), d);

const wo = (key: string, over: Record<string, unknown> = {}) => ({ key, lineId: key, transactionRef: "T", paidDate: "2026-11-01", supporterId: "D-77", supporterName: "Sample Supporter", group: "", itemId: "PUMP", itemName: "Small Pump", amount: 300, quantity: 1, intention: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", categoryId: "water", status: "ready", ...over });

beforeEach(async () => {
  d = deps();
  const login = (email: string, role: string) => ({ email, name: email.split("@")[0], role, hash: hashPassword(PASS) });
  await d.store.putConfig("_platform", { ...defaultConfig(), logins: [login("pat@platform.org", "platform")] } as never);
  // Alpha funds. It sorts pumps into a category with a workflow, has two partners, and has assigned two gifts to p1 and one to p2.
  await d.store.putConfig("alpha", { ...defaultConfig(), orgName: "Alpha Trust", categories: [{ id: "water", name: "Water", keywords: [], frameworkId: "wf-pump" }], itemMap: { PUMP: "water" }, frameworks: [{ id: "wf-pump", name: "Pump workflow", steps: [] }],
    projects: [{ id: "p1", name: "Beta Relief" }, { id: "p2", name: "Another Partner" }],
    assignments: { records: [{ key: "a1", partnerId: "p1", giftProjectId: "", itemId: "PUMP", parts: 1, how: "manual", at: "2026-11-02T10:00:00Z", batch: 1 }, { key: "a2", partnerId: "p1", giftProjectId: "", itemId: "PUMP", parts: 1, how: "manual", at: "2026-11-02T10:00:00Z", batch: 1 }, { key: "a3", partnerId: "p2", giftProjectId: "", itemId: "PUMP", parts: 1, how: "manual", at: "2026-11-02T10:00:00Z", batch: 1 }] },
    logins: [login("ada@alpha.org", "admin")] } as never);
  await d.store.saveWorkOrders("alpha", [wo("a1", { tribute: "For an invented well" }), wo("a2"), wo("a3")] as never);
  // Beta is the super partner's own organisation: empty, with no catalogue and no CRM.
  await d.store.putConfig("beta", { ...defaultConfig(), orgName: "Beta Relief", logins: [login("bea@beta.org", "admin")] } as never);
  await d.store.putConfig("gamma", { ...defaultConfig(), orgName: "Gamma", logins: [login("gus@gamma.org", "admin")] } as never);
});

describe("linking two organisations", () => {
  it("is done by the platform administrator, makes the funding organisation a funder of the super partner, and is logged in both", async () => {
    const r = await link();
    expect(r.status).toBe(200);
    const made = (r.body as { links: { id: string; upOrg: string; downOrg: string; funderId: string; seePartners: boolean }[] }).links[0];
    expect(made).toMatchObject({ id: "L1", upOrg: "alpha", partnerId: "p1", downOrg: "beta", seePartners: false });
    const funders = ((await d.store.getConfig("beta"))?.proposals as { funders: { id: string; name: string }[] }).funders;
    expect(funders).toEqual([expect.objectContaining({ id: made?.funderId, name: "Alpha Trust" })]);
    expect((await d.store.listChanges("alpha", 5)).some((e) => String((e.record as { note?: string }).note).includes("super partner"))).toBe(true);
    expect((await d.store.listChanges("beta", 5)).some((e) => String((e.record as { note?: string }).note).includes("now funds this organisation"))).toBe(true);
  });
  it("refuses an unknown partner, the same link twice, and anyone who is not the platform administrator", async () => {
    expect((await link({ partnerId: "nobody" })).status).toBe(400);
    await link();
    expect((await link()).status).toBe(400);
    expect((await handleSignIn(post({ action: "platform-link-add", upOrg: "alpha", partnerId: "p2", downOrg: "gamma" }, await signIn("ada@alpha.org")), d)).status).toBe(403);
  });
});

describe("a super partner receives gifts", () => {
  it("sees nothing until it is linked, then only what was assigned to it, with no donor", async () => {
    expect((await read(await signIn("bea@beta.org"))).incoming).toBeUndefined();
    await link();
    const body = await read(await signIn("bea@beta.org"));
    expect(body.incoming).toEqual([expect.objectContaining({ link: "L1", from: "Alpha Trust", batch: 1 })]);
    expect(body.incoming?.[0]?.gifts.map((g) => g.key)).toEqual(["a1", "a2"]);
    expect(JSON.stringify(body.incoming)).not.toMatch(/Sample Supporter|D-77/);
    expect((await read(await signIn("gus@gamma.org"))).incoming).toBeUndefined();
  });
  it("accepts a gift: a work order appears in its own Gifts, sorted and with its workflow, and the funding organisation sees the answer", async () => {
    await link();
    const bea = await signIn("bea@beta.org");
    const r = await act(bea, { action: "sup-accept", link: "L1", keys: ["a1"] });
    expect(r.status).toBe(200);
    expect((r.body as { message: string }).message).toContain("1 work order added to Gifts, with the setup of 1 item copied from Alpha Trust");
    const mine = await d.store.listWorkOrders("beta");
    expect(mine.map((w) => w.key)).toEqual(["L1:a1"]);
    expect(mine[0]).toMatchObject({ supporterName: "Alpha Trust", itemId: "PUMP", categoryId: "water", tribute: "For an invented well", upstream: { link: "L1", org: "alpha", gift: "a1", key: "a1" } });
    expect(JSON.stringify(mine)).not.toMatch(/Sample Supporter|D-77/);
    const beta = await d.store.getConfig("beta");
    expect(beta?.itemMap).toEqual({ PUMP: "water" });
    expect(beta?.frameworks?.map((f) => f.id)).toEqual(["wf-pump"]);
    const answers = (await d.store.getConfig("alpha"))?.confirmations?.records ?? [];
    expect(answers).toEqual([expect.objectContaining({ key: "a1", partnerId: "p1", answer: "confirmed", by: "bea (Beta Relief)" })]);
    expect((r.body as { incoming: { gifts: { key: string; state: string }[] }[] }).incoming[0]?.gifts.map((g) => g.state)).toEqual(["confirmed", "waiting"]);
  });
  it("makes nothing twice, and refuses with a reason that reaches the funding organisation", async () => {
    await link();
    const bea = await signIn("bea@beta.org");
    await act(bea, { action: "sup-accept", link: "L1", keys: ["a1"] });
    expect((await act(bea, { action: "sup-accept", link: "L1", keys: ["a1"] })).status).toBe(400);
    expect((await d.store.listWorkOrders("beta")).length).toBe(1);
    expect((await act(bea, { action: "sup-refuse", link: "L1", keys: ["a2"] })).status).toBe(400); // a reason is needed
    expect((await act(bea, { action: "sup-refuse", link: "L1", keys: ["a2"], reason: "No capacity in that district" })).status).toBe(200);
    const answers = (await d.store.getConfig("alpha"))?.confirmations?.records ?? [];
    expect(answers.find((c) => c.key === "a2")).toMatchObject({ answer: "rejected", reason: "No capacity in that district" });
    expect((await d.store.listWorkOrders("beta")).length).toBe(1);
  });
  it("cannot take a gift assigned to another partner, and another organisation cannot use the link", async () => {
    await link();
    expect((await act(await signIn("bea@beta.org"), { action: "sup-accept", link: "L1", keys: ["a3"] })).status).toBe(400);
    expect((await act(await signIn("gus@gamma.org"), { action: "sup-accept", link: "L1", keys: ["a1"] })).status).toBe(400);
    expect(await d.store.listWorkOrders("beta")).toEqual([]);
    expect(await d.store.listWorkOrders("gamma")).toEqual([]);
  });
});

/**
 * super-handler.test.ts
 *
 * What it does: tests super partners on the server (DECISIONS 436, 437): a funding organisation makes a partner a super partner from its profile (a new organisation, or a request an existing one accepts); the super partner chooses for each batch to deliver or to delegate; delegated gifts become work orders in its own organisation while the answer lands in the funding organisation; its people switch between the two views; the platform administrator watches the links. Invented organisations, partners, donors and gifts only.
 * Who calls it: vitest. Depends on: signin-handler.ts and handlers.ts (the real addresses) and the memory store.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { handleMe, handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { addProject } from "../06-projects/structure";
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
type Reply = { incoming?: { link: string; from: string; batch: number; gifts: { key: string; state: string }[] }[]; links?: { partners: { partnerId: string; org: string; name: string; pending: boolean }[]; requests: { id: string; from: string }[] } };
const read = async (cookie: string) => (await handleOutcomes({ method: "GET", query: {}, headers: { cookie } }, d)).body as Reply;
const act = (cookie: string, body: unknown) => handleOutcomes({ method: "POST", query: {}, headers: { cookie }, body }, d);
const org = (cookie: string, body: unknown) => handleSignIn(post(body, cookie), d);
const me = async (cookie: string) => (await handleMe({ method: "GET", query: {}, headers: { cookie } }, d)).body as { org: string; otherSide?: string };

const wo = (key: string, over: Record<string, unknown> = {}) => ({ key, lineId: key, transactionRef: "T", paidDate: "2026-11-01", supporterId: "D-77", supporterName: "Sample Supporter", group: "", itemId: "PUMP", itemName: "Small Pump", amount: 300, quantity: 1, intention: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", categoryId: "water", status: "ready", ...over });
const login = (email: string, role: string, over: Record<string, unknown> = {}) => ({ email, name: email.split("@")[0], role, hash: hashPassword(PASS), ...over });

// Two partners made the way the app makes them, then given short ids for the examples.
const partners = addProject(addProject([], "Beta Relief").value, "Another Partner").value.map((p, i) => ({ ...p, id: `p${i + 1}` }));

beforeEach(async () => {
  d = deps();
  await d.store.putConfig("_platform", { ...defaultConfig(), logins: [login("pat@platform.org", "platform")] } as never);
  // Alpha funds. It sorts pumps into a category with a workflow, has two partners, and has assigned two gifts to p1 and one to p2. Bea is the administrator of partner p1.
  await d.store.putConfig("alpha", { ...defaultConfig(), orgName: "Alpha Trust", orgKind: "test", categories: [{ id: "water", name: "Water", keywords: [], frameworkId: "wf-pump" }], itemMap: { PUMP: "water" }, frameworks: [{ id: "wf-pump", name: "Pump workflow", steps: [] }],
    projects: partners,
    assignments: { records: [{ key: "a1", partnerId: "p1", giftProjectId: "", itemId: "PUMP", parts: 1, how: "manual", at: "2026-11-02T10:00:00Z", batch: 1 }, { key: "a2", partnerId: "p1", giftProjectId: "", itemId: "PUMP", parts: 1, how: "manual", at: "2026-11-02T10:00:00Z", batch: 1 }, { key: "a3", partnerId: "p2", giftProjectId: "", itemId: "PUMP", parts: 1, how: "manual", at: "2026-11-02T10:00:00Z", batch: 1 }] },
    logins: [login("ada@alpha.org", "admin"), login("bea@beta.org", "partner", { partnerId: "p1", access: "admin" })] } as never);
  await d.store.saveWorkOrders("alpha", [wo("a1", { tribute: "For an invented well" }), wo("a2"), wo("a3")] as never);
  // Gamma is an organisation that already exists.
  await d.store.putConfig("gamma", { ...defaultConfig(), orgName: "Gamma Aid", logins: [login("gus@gamma.org", "admin")] } as never);
});
const make = async () => org(await signIn("ada@alpha.org"), { action: "super-make", partnerId: "p1" });

describe("making a partner a super partner, from its profile", () => {
  it("gives the partner its own organisation, run by its own administrator, with the funding organisation as its funder", async () => {
    const r = await make();
    expect(r.status).toBe(200);
    const made = await d.store.getConfig("beta-relief");
    expect(made).toMatchObject({ orgName: "Beta Relief", orgKind: "test", crm: { kind: "upload" } });
    expect(made?.logins?.map((l) => [l.email, l.role])).toEqual([["bea@beta.org", "admin"]]);
    expect((made?.proposals as { funders: { name: string }[] }).funders.map((f) => f.name)).toEqual(["Alpha Trust"]);
    expect((await read(await signIn("ada@alpha.org"))).links?.partners).toEqual([{ partnerId: "p1", org: "beta-relief", name: "Beta Relief", pending: false }]);
    expect((await d.store.listChanges("alpha", 5)).some((e) => String((e.record as { note?: string }).note).includes("is now a super partner"))).toBe(true);
  });
  it("needs the partner to have an administrator, and refuses a second time and anyone who may not change settings", async () => {
    expect((await org(await signIn("ada@alpha.org"), { action: "super-make", partnerId: "p2" })).status).toBe(400); // nobody to run it
    await make();
    expect((await make()).status).toBe(400);
    expect((await org(await signIn("gus@gamma.org"), { action: "super-make", partnerId: "p1" })).status).toBe(400); // not its partner
  });
  it("gives a partner with no administrator one in the same step, and names the new organisation as asked (decision 445)", async () => {
    const ada = await signIn("ada@alpha.org");
    const who = { name: "Cy Carer", email: "Cy@Care.org", password: "a-temporary-word" };
    // A short password, or an email that already has an account, is refused and nothing is made.
    expect((await org(ada, { action: "super-make", partnerId: "p2", admin: { ...who, password: "short" } })).status).toBe(400);
    expect((await org(ada, { action: "super-make", partnerId: "p2", admin: { ...who, email: "bea@beta.org" } })).status).toBe(400);
    expect(await d.store.getConfig("care-network")).toBeNull();
    expect((await org(ada, { action: "super-make", partnerId: "p2", orgName: "Care Network", admin: who })).status).toBe(200);
    // The person is the partner's administrator in the funding organisation, and the administrator of the new one, with a password to change at the first sign-in.
    const mine = (await d.store.getConfig("alpha"))?.logins?.find((l) => l.email === "cy@care.org");
    expect(mine).toMatchObject({ name: "Cy Carer", role: "partner", partnerId: "p2", access: "admin", mustChange: true });
    const made = await d.store.getConfig("care-network");
    expect(made?.orgName).toBe("Care Network");
    expect(made?.logins?.map((l) => [l.email, l.role, l.mustChange])).toEqual([["cy@care.org", "admin", true]]);
  });
  it("lets the organisation that asked withdraw while it is pending, and never once it is accepted (decision 446)", async () => {
    const ada = await signIn("ada@alpha.org");
    await org(ada, { action: "super-request", partnerId: "p2", code: "gamma" });
    expect((await org(await signIn("gus@gamma.org"), { action: "super-withdraw", partnerId: "p2" })).status).toBe(400); // not the one that asked
    expect((await org(ada, { action: "super-withdraw", partnerId: "p2" })).status).toBe(200);
    expect((await read(ada)).links?.partners ?? []).toEqual([]);
    expect((await read(await signIn("gus@gamma.org"))).links?.requests ?? []).toEqual([]);
    expect((await d.store.listChanges("gamma", 5)).some((e) => String((e.record as { note?: string }).note).includes("withdrew its request"))).toBe(true);
    // An accepted link (its own organisation is approved at once) cannot be withdrawn here.
    await make();
    expect((await org(ada, { action: "super-withdraw", partnerId: "p1" })).status).toBe(400);
  });
  it("asks an organisation that exists by its short code, which becomes a super partner only once its administrator accepts", async () => {
    const ada = await signIn("ada@alpha.org");
    expect((await org(ada, { action: "super-request", partnerId: "p2", code: "nowhere" })).status).toBe(400);
    expect((await org(ada, { action: "super-request", partnerId: "p2", code: "gamma" })).status).toBe(200);
    expect((await read(ada)).links?.partners).toEqual([{ partnerId: "p2", org: "gamma", name: "Gamma Aid", pending: true }]);
    const gus = await signIn("gus@gamma.org");
    const asked = (await read(gus)).links?.requests ?? [];
    expect(asked).toEqual([{ id: "L1", from: "Alpha Trust" }]);
    expect((await read(gus)).incoming).toBeUndefined(); // nothing is handed over while it is only asked
    expect((await org(ada, { action: "super-accept", id: "L1" })).status).toBe(400); // only the organisation asked can accept
    expect((await org(gus, { action: "super-accept", id: "L1" })).status).toBe(200);
    expect((await read(ada)).links?.partners[0]?.pending).toBe(false);
    expect((await read(gus)).incoming?.[0]?.gifts.map((g) => g.key)).toEqual(["a3"]);
  });
  it("lets the organisation asked decline, which leaves no link", async () => {
    await org(await signIn("ada@alpha.org"), { action: "super-request", partnerId: "p2", code: "gamma" });
    expect((await org(await signIn("gus@gamma.org"), { action: "super-decline", id: "L1" })).status).toBe(200);
    expect((await read(await signIn("ada@alpha.org"))).links).toBeUndefined();
  });
});

describe("the super partner chooses to deliver or to delegate", () => {
  // Bea signs in to the first place her email is found. From there she can reach both views.
  const sides = async () => { const first = await signIn("bea@beta.org"); const other = cookieOf(await org(first, { action: "switch-side" })); return (await me(first)).org === "alpha" ? { partner: first, own: other } : { partner: other, own: first }; };
  it("delivers a gift itself with an ordinary answer: nothing leaves the funding organisation", async () => {
    await make();
    const { partner } = await sides();
    expect((await act(partner, { action: "cnf-confirm", key: "a1" })).status).toBe(200);
    expect(await d.store.listWorkOrders("beta-relief")).toEqual([]);
    expect((await d.store.getConfig("alpha"))?.confirmations?.records[0]).toMatchObject({ key: "a1", answer: "confirmed" });
    expect((await d.store.getConfig("alpha"))?.confirmations?.records[0]).not.toHaveProperty("delegated");
  });
  it("delegates a gift from the partner's view: a work order appears in its own organisation, and the gift leaves the work it delivers itself", async () => {
    await make();
    const { partner } = await sides();
    const r = await act(partner, { action: "cnf-delegate", keys: ["a1"] });
    expect(r.status).toBe(200);
    expect((r.body as { message: string }).message).toContain("Delegated. 1 work order added to your organisation's Gifts, with the setup of 1 item copied from Alpha Trust.");
    const mine = await d.store.listWorkOrders("beta-relief");
    expect(mine[0]).toMatchObject({ key: "L1:a1", supporterName: "Alpha Trust", categoryId: "water", tribute: "For an invented well", upstream: { link: "L1", org: "alpha", gift: "a1", key: "a1" } });
    expect(JSON.stringify(mine)).not.toMatch(/Sample Supporter|D-77/);
    expect((await d.store.getConfig("alpha"))?.confirmations?.records[0]).toMatchObject({ key: "a1", answer: "confirmed", delegated: "L1" });
    const slice = r.body as { assignments: { key: string }[]; superOrg: string };
    expect(slice.superOrg).toBe("Beta Relief");
    expect(slice.assignments.map((x) => x.key)).toEqual(["a2"]); // the delegated gift is worked in its own organisation now
  });
  it("delegates from its own organisation too, makes nothing twice, and refuses with a reason", async () => {
    await make();
    const { own } = await sides();
    expect((await read(own)).incoming?.[0]?.gifts.map((g) => g.key)).toEqual(["a1", "a2"]);
    expect(JSON.stringify((await read(own)).incoming)).not.toMatch(/Sample Supporter|D-77/);
    expect((await act(own, { action: "sup-accept", link: "L1", keys: ["a1"] })).status).toBe(200);
    expect((await act(own, { action: "sup-accept", link: "L1", keys: ["a1"] })).status).toBe(400);
    expect((await d.store.listWorkOrders("beta-relief")).length).toBe(1);
    expect((await act(own, { action: "sup-refuse", link: "L1", keys: ["a2"] })).status).toBe(400); // a reason is needed
    expect((await act(own, { action: "sup-refuse", link: "L1", keys: ["a2"], reason: "No capacity in that district" })).status).toBe(200);
    expect((await d.store.getConfig("alpha"))?.confirmations?.records.find((c) => c.key === "a2")).toMatchObject({ answer: "rejected", reason: "No capacity in that district" });
  });
  it("cannot take a gift assigned to another partner, and an ordinary partner cannot delegate", async () => {
    await make();
    const { own } = await sides();
    expect((await act(own, { action: "sup-accept", link: "L1", keys: ["a3"] })).status).toBe(400);
    const cfg = (await d.store.getConfig("alpha"))!;
    await d.store.putConfig("alpha", { ...cfg, logins: [...(cfg.logins ?? []), login("pam@other.org", "partner", { partnerId: "p2", access: "admin" })] } as never);
    const r = await act(await signIn("pam@other.org"), { action: "cnf-delegate", keys: ["a3"] });
    expect(r.status).toBe(400);
    expect((r.body as { error: string }).error).toBe("Delegating is for a super partner with its own organisation.");
  });
});

describe("one sign-in, two views", () => {
  it("lets the super partner's administrator switch between the partner's view and its own organisation, and nobody else", async () => {
    expect((await me(await signIn("bea@beta.org"))).otherSide).toBeUndefined(); // an ordinary partner has one view
    await make();
    const first = await signIn("bea@beta.org");
    const here = await me(first);
    expect(here.otherSide).toBe(here.org === "alpha" ? "Beta Relief: your organisation" : "Partner view for Alpha Trust");
    const other = cookieOf(await org(first, { action: "switch-side" }));
    expect((await me(other)).org).toBe(here.org === "alpha" ? "beta-relief" : "alpha");
    expect((await me(cookieOf(await org(other, { action: "switch-side" })))).org).toBe(here.org);
    expect((await org(await signIn("ada@alpha.org"), { action: "switch-side" })).status).toBe(400);
  });
});

describe("the platform administrator watches the links", () => {
  it("sees every link with the organisations' names, and can remove one, after which nothing more is offered", async () => {
    await make();
    const pf = await platform();
    const list = (await org(pf, { action: "platform-links" })).body as { links: { id: string; upOrg: string; downOrg: string }[]; orgs: { id: string; name: string }[] };
    expect(list.links).toEqual([expect.objectContaining({ id: "L1", upOrg: "alpha", downOrg: "beta-relief", seePartners: false })]);
    expect(list.orgs.find((o) => o.id === "beta-relief")?.name).toBe("Beta Relief");
    expect((await org(pf, { action: "platform-link-remove", id: "L1" })).status).toBe(200);
    expect((await read(await signIn("ada@alpha.org"))).links).toBeUndefined();
    expect((await org(await signIn("ada@alpha.org"), { action: "platform-links" })).status).toBe(403);
  });
});

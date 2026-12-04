/**
 * sample-gifts.test.ts
 *
 * What it does: tests that an empty sandbox loads its own sample gifts, workflows and setup in one request (DECISIONS 374), with the funder scenarios (DECISIONS 415), then the scenario, and that a production organisation gets nothing.
 * Who calls it: vitest. Depends on: the handlers and the memory store. Invented data throughout.
 */
import { describe, expect, it } from "vitest";
import { openContinuations } from "../04b-commitments/continuation";
import { handleDemoLogin, handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { isSampleGift } from "./outcomes/sample-gifts";
import { defaultConfig, memoryStore } from "./store";
import { PERMISSIONS as P } from "../../app/menu";
import { funderPermsFor } from "../29-proposals/funder-access";
import { SESSION_COOKIE, signToken, type Claims } from "./launch-token";

const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });

async function empty(orgKind: "test" | "production") {
  const d: Deps = { store: memoryStore(), secrets: { launch: "l", session: "s", cron: "c" }, nowMs: () => Date.parse("2027-03-15T09:00:00Z"), newId: (() => { let n = 0; return () => `id${++n}`; })(), connector: () => null, storage: "memory", demoLogin: true };
  await d.store.putConfig("demo", { ...defaultConfig(), orgKind });
  const cookie = (await handleDemoLogin(req(), d)).headers?.["set-cookie"]?.split(";")[0] as string;
  const post = (action: string) => handleOutcomes(req({ method: "POST", headers: { cookie }, body: { action } }), d);
  return { d, post };
}

describe("sample data in an empty sandbox", () => {
  it("brings its own gifts, each in a workflow, then the setup and the scenario", async () => {
    const { d, post } = await empty("test");
    expect((await post("sample-load")).status).toBe(200);
    const gifts = await d.store.listWorkOrders("demo");
    expect(gifts.length).toBeGreaterThan(40);
    expect(gifts.every((w) => isSampleGift(w) && (w.customAmount === true || (w.frameworkId ?? "") !== ""))).toBe(true);
    // The two cases a tester could not otherwise see: a custom amount, and a plan replaced by a new one.
    expect(gifts.filter((w) => w.customAmount === true)).toHaveLength(1);
    expect(gifts.filter((w) => w.heldByRep === true && w.repName === "Sample Rep A").length).toBeGreaterThanOrEqual(1); // a rep-held gift to look at (DECISIONS 464)
    const asked = openContinuations(gifts, "2027-03-15");
    expect(asked.map((c) => c.supporterName)).toEqual(["Sample Supporter P"]);
    const c = (await d.store.getConfig("demo"))!;
    expect(c.beneficiaries!.records.length).toBeGreaterThan(0);
    expect((await post("sample-scenario-load")).status).toBe(200);
    expect((await d.store.getConfig("demo"))!.assignments!.records.length).toBeGreaterThanOrEqual(10);
  });
  it("does not double the gifts, even after the sample setup is removed and loaded again", async () => {
    const { d, post } = await empty("test");
    await post("sample-load");
    const first = (await d.store.listWorkOrders("demo")).length;
    await post("sample-remove");
    expect((await post("sample-load")).status).toBe(200);
    expect((await d.store.listWorkOrders("demo")).length).toBe(first);
  });
  it("brings the funder scenarios (DECISIONS 415): sample funders, four proposals and the gifts their payments released, and takes them away again", async () => {
    const { d, post } = await empty("test");
    const loaded = await post("sample-load");
    expect((loaded.body as { warning: string }).warning).toMatch(/3 sample funders and 4 proposals/);
    const ps = (await d.store.getConfig("demo"))!.proposals!;
    expect(ps.records.map((p) => (p as { id: string }).id)).toEqual(["SAMPLE-P1", "SAMPLE-P2", "SAMPLE-P3", "SAMPLE-P4"]);
    const released = (await d.store.listWorkOrders("demo")).filter((w) => w.proposal);
    expect(released.length).toBe(3);
    expect(released.every((w) => isSampleGift(w) && (w.frameworkId ?? "") !== "")).toBe(true);
    await post("sample-remove");
    expect((await d.store.getConfig("demo"))!.proposals!.records).toEqual([]);
    expect((await d.store.listWorkOrders("demo")).some((w) => w.proposal)).toBe(false);
  });
  it("removes the sample gifts with the sample data, and every record made from them, then loads a fresh set (DECISIONS 416)", async () => {
    const { d, post } = await empty("test");
    await post("sample-load");
    await post("sample-scenario-load");
    const before = (await d.store.listWorkOrders("demo")).length;
    const removed = await post("sample-remove");
    expect((removed.body as { warning: string }).warning).toMatch(/sample gifts were removed too/);
    expect(await d.store.listWorkOrders("demo")).toEqual([]);
    const c = (await d.store.getConfig("demo"))!;
    expect([c.assignments!.records.length, c.confirmations!.records.length, c.allocations!.records.length, c.progress!.records.length]).toEqual([0, 0, 0, 0]);
    expect((await post("sample-load")).status).toBe(200);
    expect((await d.store.listWorkOrders("demo")).length).toBe(before);
  });
  it("adds a sign-in for each sample partner and three for each sample funder, none usable until given a password, and removes only those (DECISIONS 419)", async () => {
    const { d, post } = await empty("test");
    const c0 = (await d.store.getConfig("demo"))!;
    await d.store.putConfig("demo", { ...c0, logins: [{ email: "real@person.example", name: "Real Person", role: "admin", hash: "scrypt$00$00" }] });
    await post("sample-load");
    const logins = (await d.store.getConfig("demo"))!.logins!;
    const sample = logins.filter((l) => l.email.endsWith("@sample.example"));
    expect(sample.filter((l) => l.role === "partner").length).toBeGreaterThanOrEqual(3);
    expect(sample.filter((l) => l.role === "funder").map((l) => l.access)).toEqual(["admin", "programmes", "compliance", "admin", "programmes", "compliance", "admin", "programmes", "compliance"]); // three sample funders (DECISIONS 505)
    expect(new Set(sample.filter((l) => l.role === "partner").map((l) => l.access))).toEqual(new Set(["admin", "field"])); // an administrator and a field officer for each sample partner
    expect(sample.every((l) => l.mustChange === true)).toBe(true);
    await post("sample-load"); // loading again adds no one twice (it is refused while loaded)
    expect((await d.store.getConfig("demo"))!.logins!.length).toBe(logins.length);
    await post("sample-remove");
    expect((await d.store.getConfig("demo"))!.logins!.map((l) => l.email)).toEqual(["real@person.example"]);
  });
  it("gives the funder and partner screens something to see and do after the scenario (DECISIONS 420)", async () => {
    const { d, post } = await empty("test");
    await post("sample-load"); await post("sample-scenario-load");
    const t = Date.parse("2027-03-15T09:00:00Z") / 1000;
    const as = (c: Partial<Claims>) => ({ method: "GET", query: {}, headers: { cookie: `${SESSION_COOKIE}=${signToken("s", { typ: "session", jti: `j${JSON.stringify(c)}`, sub: "x", name: "X", org: "demo", iat: t, exp: t + 3600, perms: [], ...c } as Claims)}` } });
    const f = (await handleOutcomes(as({ perms: funderPermsFor("admin", P.access), funder: "FND-0001" }), d)).body as { waiting: { proposalId: string }[]; gifts: { key: string; stage: string }[] };
    expect(f.waiting.map((w) => w.proposalId)).toEqual(["SAMPLE-P1", "SAMPLE-P2"]); // an amendment and a proposal to approve
    expect(f.gifts.find((g) => g.key === "SAMPLE-P4-L1-T1")?.stage).toBe("Complete"); // the closed pilot is complete
    expect(new Set(f.gifts.map((g) => g.stage)).size).toBeGreaterThanOrEqual(2); // more than one stage to see
    const partners = ((await d.store.getConfig("demo"))!.projects as { id: string; reference?: string }[]).filter((p) => (p.reference ?? "").startsWith("SAMPLE-")).map((p) => p.id);
    const asked: string[] = [];
    for (const id of partners) asked.push(...(((await handleOutcomes(as({ perms: [P.access, "outcomes.partner"], partner: id }), d)).body as { priceRequests?: { status: string }[] }).priceRequests ?? []).map((r) => r.status));
    expect(asked).toContain("requested"); // a partner has a price request to answer
  });
  it("puts nothing in a production organisation", async () => {
    const { d, post } = await empty("production");
    expect((await post("sample-load")).status).toBe(400);
    expect(await d.store.listWorkOrders("demo")).toEqual([]);
  });
});

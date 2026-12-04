/**
 * world-handler.test.ts
 *
 * What it does: makes a whole test world on the server (DECISIONS 438) and checks the journey across the two sandboxes: the funding sandbox with its sample data and scenario, the super partner with its own sandbox, the delegated gifts as work orders there, and those gifts taken on by its own partners. Invented data only.
 * Who calls it: vitest. Depends on: signin-handler.ts (the platform's one address) and the memory store.
 */

import { beforeAll, describe, expect, it } from "vitest";
import { type Deps, type HttpRequest } from "./handlers";
import { hashPassword } from "./logins";
import { handleSignIn } from "./signin-handler";
import { defaultConfig, memoryStore } from "./store";
import { WORLD_STEPS } from "./world-handler";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
let n = 0;
const d: Deps = { store: memoryStore(), secrets: SECRETS, nowMs: () => 1_800_000_000_000, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false };
const post = (body: unknown, cookie = ""): HttpRequest => ({ method: "POST", query: {}, headers: cookie ? { cookie } : {}, body });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
const said: string[] = [];
let funder = "", own = "";

beforeAll(async () => {
  await d.store.putConfig("_platform", { ...defaultConfig(), logins: [{ email: "pat@platform.org", name: "Pat", role: "platform", hash: hashPassword("a-long-invented-password") }] } as never);
  const pat = cookieOf(await handleSignIn(post({ email: "pat@platform.org", password: "a-long-invented-password" }), d));
  const pf = cookieOf(await handleSignIn(post({ action: "switch-org", org: "_platform" }, pat), d));
  // The browser asks for the steps in turn; so does this.
  let step: string | undefined = "make", world: number | undefined;
  while (step) {
    const r = await handleSignIn(post({ action: "platform-world-step", step, ...(world ? { world } : {}) }, pf), d);
    const b = r.body as { world?: number; words?: string; next?: string; error?: string };
    if (r.status !== 200) throw new Error(`${step}: ${b.error}`);
    said.push(`${step}: ${b.words}`);
    world = b.world; step = b.next;
  }
  funder = `world${world}`;
  own = ((await d.store.getConfig("_platform"))?.links?.records ?? []).find((l) => l.upOrg === funder)?.downOrg ?? "";
}, 120_000);

describe("a test world", () => {
  it("runs every step, in order", () => {
    expect(said.map((s) => s.split(":")[0])).toEqual([...WORLD_STEPS]);
  });
  it("makes two sandboxes, named as one world, joined by a link", async () => {
    expect((await d.store.getConfig(funder))).toMatchObject({ orgName: "Test world 1: Funding organisation", orgKind: "test" });
    expect((await d.store.getConfig(own))?.orgName).toMatch(/^Test world 1: .+ \(super partner\)$/);
    expect((await d.store.getConfig(own))?.orgKind).toBe("test");
    // Every feature is on in both, the Users page among them, so nothing has to be switched on before testing.
    expect((await d.store.getConfig(funder))?.features?.["users"]).toBe(true);
    expect((await d.store.getConfig(own))?.features).toEqual((await d.store.getConfig(funder))?.features);
  });
  it("is a chain of three: the middle organisation has a partner with a sandbox of its own, holding gifts handed down to it (DECISIONS 509)", async () => {
    const links = (await d.store.getConfig("_platform"))?.links?.records ?? [];
    const third = links.find((l) => l.upOrg === own)?.downOrg ?? "";
    expect(third).not.toBe("");
    const cfg = (await d.store.getConfig(third))!;
    expect(cfg.orgName).toMatch(/^Test world 1: .+ \(partner of the middle organisation\)$/);
    expect(cfg.orgKind).toBe("test");
    expect((await d.store.listWorkOrders(third)).length).toBeGreaterThan(0);
    // the sample of today's work is in each: reps, funder payments waiting and a removed record
    const top = (await d.store.getConfig(funder))!;
    expect((top.reps ?? []).map((r) => r.id).sort()).toEqual(["SAMPLE-C-101", "SAMPLE-C-102"]);
    expect(((top.proposals as { arrivals?: unknown[] }).arrivals ?? []).length).toBe(4);
    expect((top.beneficiaries?.kept ?? []).map((k) => k.record.name)).toEqual(["Sample Former Student"]);
  });
  it("fills the funding sandbox: gifts, partners, funders and proposals, with gifts at every stage", async () => {
    const cfg = (await d.store.getConfig(funder))!;
    expect((await d.store.listWorkOrders(funder)).length).toBeGreaterThan(20);
    expect((cfg.projects ?? []).length).toBeGreaterThan(2);
    expect((cfg.proposals as { records: unknown[] }).records.length).toBe(4);
    expect((cfg.assignments?.records ?? []).length).toBeGreaterThan(10);
    expect((cfg.progress?.records ?? []).some((p) => p.id === "complete")).toBe(true);
    // One sample person for each staff role, to try roles and access by signing in as them.
    expect((cfg.logins ?? []).filter((l) => l.email.includes(".staff@sample.example")).map((l) => l.role).sort()).toEqual(["admin", "agent", "gifts", "manager", "viewer"]);
    expect((cfg.logins ?? []).every((l) => !l.email.includes(".staff@") || l.mustChange === true)).toBe(true);
  });
  it("gives no partner in the super partner's own sandbox the super partner's name, and no project made from a gift asks for set-up", async () => {
    const link = ((await d.store.getConfig("_platform"))?.links?.records ?? [])[0]!;
    const superName = ((await d.store.getConfig(funder))?.projects ?? []).find((p) => p.id === link.partnerId)!.name;
    const cfg = (await d.store.getConfig(own))!;
    expect((cfg.projects ?? []).some((p) => p.name === superName)).toBe(false);
    expect((cfg.projects ?? []).some((p) => p.name === "Sample Field Partner")).toBe(true);
    expect((cfg.logins ?? []).some((l) => l.name.includes(superName) && l.email.endsWith("@sample.example"))).toBe(false);
    // Every project made from a gift that has partners was equipped by the sample setup, so it reads Ready (sample), not Needs set-up.
    for (const c of [cfg, (await d.store.getConfig(funder))!]) expect((c.giftProjects ?? []).filter((g) => g.auto && g.partnerIds.length > 0 && !g.sampleAttached).map((g) => g.name)).toEqual([]);
  });
  it("delegates some of the super partner's gifts and leaves others waiting, to try by hand", async () => {
    const cfg = (await d.store.getConfig(funder))!;
    const link = ((await d.store.getConfig("_platform"))?.links?.records ?? [])[0]!;
    const mine = (cfg.assignments?.records ?? []).filter((a) => a.partnerId === link.partnerId);
    const delegated = (cfg.confirmations?.records ?? []).filter((c) => c.partnerId === link.partnerId && c.delegated === link.id);
    const answered = new Set((cfg.confirmations?.records ?? []).filter((c) => c.partnerId === link.partnerId).map((c) => c.key));
    expect(delegated.length).toBeGreaterThan(0);
    expect(mine.filter((a) => !answered.has(a.key)).length).toBeGreaterThan(0);
  });
  it("turns each delegated gift into work orders in the super partner's sandbox, with no donor of the funding sandbox", async () => {
    const handed = (await d.store.listWorkOrders(own)).filter((w) => w.upstream);
    expect(handed.length).toBeGreaterThan(0);
    expect(handed.every((w) => w.supporterName === "Test world 1: Funding organisation" && w.upstream?.sample === true && w.categoryId !== "")).toBe(true);
    expect(JSON.stringify(handed)).not.toContain("Sample Supporter");
  });
  it("takes the delegated gifts on in the super partner's sandbox: assigned to its own partners, and followed", async () => {
    const cfg = (await d.store.getConfig(own))!;
    const handed = (await d.store.listWorkOrders(own)).filter((w) => w.upstream);
    const keys = new Set(handed.map((w) => (w.subscriptionId ? `sub:${w.subscriptionId}` : w.key)));
    const assigned = (cfg.assignments?.records ?? []).filter((a) => keys.has(a.key));
    const of = (list: { key: string }[] | undefined): number => (list ?? []).filter((x) => keys.has(x.key)).length;
    expect(assigned.length).toBe(keys.size);
    expect(of(cfg.confirmations?.records)).toBe(keys.size); // each was answered by one of its own partners
    expect(of(cfg.allocations?.records)).toBeGreaterThan(0);
    expect((cfg.progress?.records ?? []).some((p) => keys.has(p.key) && p.id === "complete")).toBe(true); // the first is taken to complete
  });
});

describe("deleting a sandbox from the platform console (decision 440)", () => {
  const pf = async () => { const pat = cookieOf(await handleSignIn(post({ email: "pat@platform.org", password: "a-long-invented-password" }), d)); return cookieOf(await handleSignIn(post({ action: "switch-org", org: "_platform" }, pat), d)); };
  const del = async (body: Record<string, unknown>) => handleSignIn(post({ action: "platform-delete-org", ...body }, await pf()), d);
  it("refuses a production organisation, a wrong confirmation, the owner's organisation and the platform's own place", async () => {
    await d.store.putConfig("live-org", { ...defaultConfig(), orgName: "Live", orgKind: "production" } as never);
    expect((await del({ org: "live-org", confirm: "live-org" })).status).toBe(400);
    expect((await del({ org: funder, confirm: "wrong" })).status).toBe(400);
    expect((await del({ org: "mwf", confirm: "mwf" })).status).toBe(400);
    expect((await del({ org: "_platform", confirm: "_platform" })).status).toBe(400);
    expect(await d.store.listOrgs()).toEqual(expect.arrayContaining([funder, own, "live-org"]));
  });
  it("tells the organisations list which sandboxes are its super partners", async () => {
    const orgs = ((await handleSignIn(post({ action: "platform-orgs" }, await pf()), d)).body as { orgs: { id: string; linked?: { id: string }[] }[] }).orgs;
    expect(orgs.find((o) => o.id === funder)?.linked?.map((x) => x.id)).toEqual([own]);
  });
  it("deletes a whole test world in one step: both sandboxes, everything in them, and their link", async () => {
    const r = await del({ org: funder, confirm: funder, linked: true });
    expect(r.status).toBe(200);
    expect((r.body as { deleted: string[] }).deleted).toEqual([funder, own]);
    expect(await d.store.listOrgs()).not.toEqual(expect.arrayContaining([funder]));
    expect(await d.store.getConfig(own)).toBeNull();
    expect(await d.store.listWorkOrders(funder)).toEqual([]);
    expect(await d.store.listWorkOrders(own)).toEqual([]);
    expect((await d.store.getConfig("_platform"))?.links?.records).toEqual([]);
    expect((await d.store.listChanges("_platform", 5)).some((e) => String((e.record as { note?: string }).note).includes("Deleted 2 sandboxes"))).toBe(true);
    expect(await d.store.listOrgs()).toContain("live-org"); // nothing else was touched
  });
});


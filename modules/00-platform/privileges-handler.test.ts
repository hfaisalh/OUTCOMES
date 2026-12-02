/**
 * privileges-handler.test.ts
 *
 * What it does: tests the Privileges screen's server actions (DECISIONS 428): a platform administrator reads and changes what a role holds, the change is saved once for every organisation and logged, a person signs in with the changed set, and nobody else can use it. Invented people only.
 * Who calls it: vitest. Depends on: signin-handler.ts (the one address), handlers.ts and the memory store.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { FUNDER_APPROVE } from "../29-proposals/funder-access";
import { handleExclude, handleMe, handleOutcomes, type Deps, type HttpRequest } from "./handlers";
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
const permsOf = async (cookie: string): Promise<string[]> => ((await handleMe({ method: "GET", query: {}, headers: { cookie } }, d)).body as { perms: string[] }).perms;
const platform = async (): Promise<string> => cookieOf(await handleSignIn(post({ action: "switch-org", org: "_platform" }, await signIn("pat@platform.org")), d));
const change = (cookie: string, body: Record<string, unknown>) => handleSignIn(post({ action: "platform-privilege-change", ...body }, cookie), d);

beforeEach(async () => {
  d = deps();
  const login = (email: string, role: string, over: Record<string, unknown> = {}) => ({ email, name: email.split("@")[0], role, hash: hashPassword(PASS), ...over });
  await d.store.putConfig("_platform", { ...defaultConfig(), logins: [login("pat@platform.org", "platform")] } as never);
  await d.store.putConfig("mwf", { ...defaultConfig(), proposals: { funders: [{ id: "F1", name: "Invented Funder" }], records: [], counter: 0, funderCounter: 1 }, logins: [login("owner@alpha.org", "admin"), login("agent@alpha.org", "agent"), login("mina@funder.example", "funder", { funderId: "F1", access: "manager" })] } as never);
});

describe("the Privileges screen's server actions", () => {
  it("starts with nothing changed", async () => {
    const r = await handleSignIn(post({ action: "platform-privileges" }, await platform()), d);
    expect(r.body).toEqual({ saved: {} });
  });
  it("switches a privilege off for a role, keeps it in the platform's own place, and logs it", async () => {
    const r = await change(await platform(), { op: "set", type: "funder", role: "manager", privilege: FUNDER_APPROVE, on: false });
    expect(r.status).toBe(200);
    expect((await d.store.getConfig("_platform"))?.privileges).toEqual({ roles: { funder: { manager: [] } }, areas: 8 });
    expect((await d.store.getConfig("mwf"))?.privileges).toBeUndefined();
    const log = await d.store.listChanges("_platform", 10);
    expect(log.some((e) => e.action === "platform-privileges" && String((e.record as { note?: string }).note).includes('"Approve proposals" switched off'))).toBe(true);
  });
  it("reaches a person the next time they sign in, in every organisation", async () => {
    expect(await permsOf(await signIn("mina@funder.example"))).toContain(FUNDER_APPROVE);
    expect(await permsOf(await signIn("agent@alpha.org"))).not.toContain(P.approveRelease);
    const pf = await platform();
    await change(pf, { op: "set", type: "funder", role: "manager", privilege: FUNDER_APPROVE, on: false });
    await change(pf, { op: "set", type: "organisation", role: "agent", privilege: P.approveRelease, on: true });
    expect(await permsOf(await signIn("mina@funder.example"))).not.toContain(FUNDER_APPROVE);
    expect(await permsOf(await signIn("agent@alpha.org"))).toContain(P.approveRelease);
    expect(await permsOf(await signIn("owner@alpha.org"))).toContain(P.settings); // the administrator is untouched
  });
  it("puts a role back to its usual set", async () => {
    const pf = await platform();
    await change(pf, { op: "set", type: "funder", role: "manager", privilege: FUNDER_APPROVE, on: false });
    const r = await change(pf, { op: "reset", type: "funder", role: "manager" });
    expect(r.body).toEqual({ saved: {} });
    expect(await permsOf(await signIn("mina@funder.example"))).toContain(FUNDER_APPROVE);
  });
  it("refuses a change to an Administrator and a privilege of another type, and saves nothing", async () => {
    const pf = await platform();
    expect((await change(pf, { op: "set", type: "organisation", role: "admin", privilege: P.settings, on: false })).status).toBe(400);
    expect((await change(pf, { op: "set", type: "funder", role: "manager", privilege: P.settings, on: true })).status).toBe(400);
    expect((await d.store.getConfig("_platform"))?.privileges).toBeUndefined();
  });
  it("is closed to an organisation's own administrator", async () => {
    const owner = await signIn("owner@alpha.org");
    expect((await handleSignIn(post({ action: "platform-privileges" }, owner), d)).status).toBe(403);
    expect((await change(owner, { op: "set", type: "funder", role: "manager", privilege: FUNDER_APPROVE, on: false })).status).toBe(403);
  });
});

describe("an organisation's own roles (decision 430)", () => {
  const org = (cookie: string, body: Record<string, unknown>) => handleSignIn(post({ action: "org-privilege-change", ...body }, cookie), d);
  const users = (cookie: string, body: Record<string, unknown>) => handleSignIn(post(body, cookie), d);
  it("lets the organisation's administrator add a role, set it, and give it to a person, who signs in with it", async () => {
    const owner = await signIn("owner@alpha.org");
    expect((await org(owner, { op: "add", type: "organisation", name: "Finance reviewer" })).status).toBe(200);
    await org(owner, { op: "set", type: "organisation", role: "o-finance-reviewer", privilege: P.dashboards, on: true });
    expect((await users(owner, { action: "user-update", email: "agent@alpha.org", role: "o-finance-reviewer" })).status).toBe(200);
    expect(await permsOf(await signIn("agent@alpha.org"))).toEqual([P.access, P.dashboards]);
    const log = await d.store.listChanges("mwf", 10);
    expect(log.some((e) => e.action === "privileges" && String((e.record as { note?: string }).note).includes('role "Finance reviewer" added'))).toBe(true);
  });
  it("sends the Users page both layers, and keeps the role in this organisation only", async () => {
    const owner = await signIn("owner@alpha.org");
    await org(owner, { op: "add", type: "funder", name: "Board member", from: "compliance" });
    const me = (await handleMe({ method: "GET", query: {}, headers: { cookie: owner } }, d)).body as { privileges: { platform: unknown; org: { added: { funder: { id: string }[] } } } };
    expect(me.privileges.platform).toEqual({});
    expect(me.privileges.org.added.funder[0]?.id).toBe("o-board-member");
    expect((await d.store.getConfig("_platform"))?.privileges).toBeUndefined();
  });
  it("gives a funder's person an added role, and refuses to remove the role while they hold it", async () => {
    const owner = await signIn("owner@alpha.org");
    await org(owner, { op: "add", type: "funder", name: "Board member", from: "compliance" });
    expect((await users(owner, { action: "user-update", email: "mina@funder.example", role: "funder", funderId: "F1", access: "o-board-member" })).status).toBe(200);
    expect((await d.store.getConfig("mwf"))?.logins?.find((l) => l.email === "mina@funder.example")?.access).toBe("o-board-member");
    expect(await permsOf(await signIn("mina@funder.example"))).not.toContain(FUNDER_APPROVE);
    const r = await org(owner, { op: "remove", type: "funder", role: "o-board-member" });
    expect(r.status).toBe(400);
    expect((r.body as { error: string }).error).toBe("1 person holds this role. Give them another role first.");
  });
  it("refuses a role that does not exist when giving one to a person", async () => {
    const owner = await signIn("owner@alpha.org");
    expect((await users(owner, { action: "user-update", email: "agent@alpha.org", role: "o-invented" })).status).toBe(400);
  });
  it("is closed to a person who may not change settings, and to a funder's own sign-in", async () => {
    expect((await org(await signIn("agent@alpha.org"), { op: "add", type: "organisation", name: "Mine" })).status).toBe(403);
    expect((await org(await signIn("mina@funder.example"), { op: "add", type: "funder", name: "Mine" })).status).toBe(403);
  });
});

describe("a person's own exceptions (decision 431)", () => {
  const exception = (cookie: string, body: Record<string, unknown>) => handleSignIn(post({ action: "user-exception", ...body }, cookie), d);
  it("gives one person a privilege their role lacks and takes away one it has, at their next sign-in, and logs it", async () => {
    const owner = await signIn("owner@alpha.org");
    expect((await exception(owner, { email: "agent@alpha.org", privilege: P.approveRelease, state: "on" })).status).toBe(200);
    expect((await exception(owner, { email: "agent@alpha.org", privilege: P.dashboards, state: "off" })).status).toBe(200);
    const perms = await permsOf(await signIn("agent@alpha.org"));
    expect(perms).toContain(P.approveRelease);
    expect(perms).not.toContain(P.dashboards);
    const me = (await handleMe({ method: "GET", query: {}, headers: { cookie: owner } }, d)).body as { logins: { email: string; grant?: string[]; deny?: string[] }[] };
    expect(me.logins.find((l) => l.email === "agent@alpha.org")).toMatchObject({ grant: [P.approveRelease], deny: [P.dashboards] });
    expect((await d.store.listChanges("mwf", 10)).some((e) => String((e.record as { note?: string }).note).includes("always on for this person"))).toBe(true);
  });
  it("clears an exception, so the person follows the role again", async () => {
    const owner = await signIn("owner@alpha.org");
    await exception(owner, { email: "mina@funder.example", privilege: FUNDER_APPROVE, state: "off" });
    expect(await permsOf(await signIn("mina@funder.example"))).not.toContain(FUNDER_APPROVE);
    await exception(owner, { email: "mina@funder.example", privilege: FUNDER_APPROVE, state: "role" });
    expect(await permsOf(await signIn("mina@funder.example"))).toContain(FUNDER_APPROVE);
    expect((await d.store.getConfig("mwf"))?.logins?.find((l) => l.email === "mina@funder.example")).not.toHaveProperty("deny");
  });
  it("refuses your own account, an Administrator, a privilege of another type, and a person who may not change settings", async () => {
    const owner = await signIn("owner@alpha.org");
    expect((await exception(owner, { email: "owner@alpha.org", privilege: P.settings, state: "off" })).status).toBe(400);
    expect((await exception(owner, { email: "mina@funder.example", privilege: P.settings, state: "on" })).status).toBe(400);
    expect((await exception(await signIn("agent@alpha.org"), { email: "mina@funder.example", privilege: FUNDER_APPROVE, state: "off" })).status).toBe(403);
  });
});

describe("the levels of an area on the server (decision 433)", () => {
  const org = (cookie: string, body: Record<string, unknown>) => handleSignIn(post({ action: "org-privilege-change", ...body }, cookie), d);
  const outcomes = (cookie: string, body?: unknown) => handleOutcomes({ method: body ? "POST" : "GET", query: {}, headers: { cookie }, ...(body ? { body } : {}) }, d);
  it("refuses a change in an area a person only views, with the area's name", async () => {
    const agent = await signIn("agent@alpha.org"); // the Fulfilment agent views the work and edits nothing
    expect((await outcomes(agent, { action: "ben-add" })).status).toBe(403);
    const owner = await signIn("owner@alpha.org");
    await org(owner, { op: "level", type: "organisation", role: "agent", subject: "gifts", level: "edit" });
    const again = await signIn("agent@alpha.org");
    const r = await outcomes(again, { action: "ben-add", kind: "person", fields: { name: "Invented Child" } });
    expect(r.status).toBe(403);
    expect((r.body as { error: string }).error).toBe("Your role does not let you change Beneficiaries. Ask your administrator.");
    expect((await handleExclude({ method: "POST", query: {}, headers: { cookie: again }, body: { key: "none", action: "exclude", reason: "test" } }, d)).status).not.toBe(403); // Gifts is theirs to edit
  });
  it("does not send the register or the proposals to a person with no view of them", async () => {
    const owner = await signIn("owner@alpha.org");
    const seen = (await outcomes(owner)).body as { proposals: { funders: unknown[] } };
    expect(seen.proposals.funders.length).toBe(1);
    await org(owner, { op: "level", type: "organisation", role: "agent", subject: "proposals", level: "none" });
    const body = (await outcomes(await signIn("agent@alpha.org"))).body as { proposals: { funders: unknown[]; records: unknown[] } };
    expect(body.proposals).toMatchObject({ funders: [], records: [] });
  });
});

describe("the Delete level on the server (decision 435)", () => {
  const org = (cookie: string, body: Record<string, unknown>) => handleSignIn(post({ action: "org-privilege-change", ...body }, cookie), d);
  const outcomes = (cookie: string, body: unknown) => handleOutcomes({ method: "POST", query: {}, headers: { cookie }, body }, d);
  it("refuses a removal to a person who edits but does not delete, and says so", async () => {
    const owner = await signIn("owner@alpha.org");
    await org(owner, { op: "level", type: "organisation", role: "agent", subject: "beneficiaries", level: "edit" });
    const agent = await signIn("agent@alpha.org");
    const r = await outcomes(agent, { action: "ben-erase", id: "PRS-0001" });
    expect(r.status).toBe(403);
    expect((r.body as { error: string }).error).toBe("Your role does not let you delete in Beneficiaries. Ask your administrator.");
    await org(owner, { op: "level", type: "organisation", role: "agent", subject: "beneficiaries", level: "delete" });
    expect((await outcomes(await signIn("agent@alpha.org"), { action: "ben-erase", id: "PRS-0001" })).status).not.toBe(403);
  });
});


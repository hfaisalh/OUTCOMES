/**
 * privileges-handler.test.ts
 *
 * What it does: tests the Privileges screen's server actions (DECISIONS 428): a platform administrator reads and changes what a role holds, the change is saved once for every organisation and logged, a person signs in with the changed set, and nobody else can use it. Invented people only.
 * Who calls it: vitest. Depends on: signin-handler.ts (the one address), handlers.ts and the memory store.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { FUNDER_APPROVE } from "../29-proposals/funder-access";
import { handleMe, type Deps, type HttpRequest } from "./handlers";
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
    expect((await d.store.getConfig("_platform"))?.privileges).toEqual({ roles: { funder: { manager: [] } } });
    expect((await d.store.getConfig("mwf"))?.privileges).toBeUndefined();
    const log = await d.store.listChanges("_platform", 10);
    expect(log.some((e) => e.action === "platform-privileges" && String((e.record as { note?: string }).note).includes('"Approve proposals" switched off'))).toBe(true);
  });
  it("reaches a person the next time they sign in, in every organisation", async () => {
    expect(await permsOf(await signIn("mina@funder.example"))).toContain(FUNDER_APPROVE);
    expect(await permsOf(await signIn("agent@alpha.org"))).not.toContain(P.mapFrameworks);
    const pf = await platform();
    await change(pf, { op: "set", type: "funder", role: "manager", privilege: FUNDER_APPROVE, on: false });
    await change(pf, { op: "set", type: "organisation", role: "agent", privilege: P.mapFrameworks, on: true });
    expect(await permsOf(await signIn("mina@funder.example"))).not.toContain(FUNDER_APPROVE);
    expect(await permsOf(await signIn("agent@alpha.org"))).toContain(P.mapFrameworks);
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

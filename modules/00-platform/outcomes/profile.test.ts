/**
 * profile.test.ts
 *
 * What it does: shows the profile-set action end to end (DECISIONS 452): an administrator saves the organisation's profile and name, a mistake is refused in words, and a person without Edit of Setup cannot change it. Invented organisation.
 * Who calls it: vitest.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../../app/menu";
import { handleLaunch, handleOutcomes, type Deps, type HttpRequest } from "../handlers";
import { signToken, type Claims } from "../launch-token";
import { defaultConfig, memoryStore } from "../store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = 1_800_000_000_000;
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
async function signIn(d: Deps, over: Partial<Claims> = {}): Promise<string> {
  const claims: Claims = { typ: "launch", jti: `L${++n}`, sub: "u1", name: "Sample User", org: "sample", perms: Object.values(P), iat: NOW_MS / 1000, exp: NOW_MS / 1000 + 60, ...over };
  return ((await handleLaunch(req({ query: { token: signToken(SECRETS.launch, claims) } }), d)).headers?.["set-cookie"] ?? "").split(";")[0] as string;
}
const save = (d: Deps, cookie: string, profile: unknown) => handleOutcomes(req({ method: "POST", headers: { cookie }, body: { action: "profile-set", profile } }), d);
const typed = { name: "Sample Relief", country: "United Kingdom", currency: "gbp", careEmail: "care@sample.example" };

let d: Deps;
beforeEach(async () => { d = deps(); await d.store.putConfig("sample", { ...defaultConfig(), orgName: "Old name" }); });

describe("saving the organisation's profile", () => {
  it("keeps the name and the details, and sends them back on this and every later read", async () => {
    const cookie = await signIn(d);
    const r = await save(d, cookie, typed);
    const want = { country: "United Kingdom", currency: "GBP", careEmail: "care@sample.example" };
    expect([r.status, (r.body as { orgName: string }).orgName, (r.body as { orgProfile: unknown }).orgProfile]).toEqual([200, "Sample Relief", want]);
    const c = await d.store.getConfig("sample");
    expect([c?.orgName, c?.orgProfile]).toEqual(["Sample Relief", want]);
    const read = await handleOutcomes(req({ headers: { cookie } }), d);
    expect((read.body as { orgProfile: unknown }).orgProfile).toEqual(want);
  });
  it("refuses a mistake in words and changes nothing", async () => {
    const r = await save(d, await signIn(d), { ...typed, currency: "pounds" });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).toContain("three letters");
    expect((await d.store.getConfig("sample"))?.orgName).toBe("Old name");
  });
  it("needs Edit of Setup", async () => {
    const r = await save(d, await signIn(d, { perms: [P.access, P.viewWorkOrders] }), typed);
    expect(r.status).toBe(403);
    expect((await d.store.getConfig("sample"))?.orgProfile).toBeUndefined();
  });
});

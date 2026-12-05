/**
 * photo.test.ts
 *
 * What it does: shows a person setting and removing their own profile photo, and who-am-I giving back the photo and each organisation's mark (DECISIONS 535). Invented people only.
 * Who calls it: vitest. Depends on: photo.ts, handlers.ts (who-am-I), logins.ts, the session token and the memory store.
 */

import { describe, expect, it } from "vitest";
import { cleanProfile } from "../32-org-profile/profile";
import { handleMe, type Deps, type HttpRequest } from "./handlers";
import { sessionCookie, signToken, type Claims } from "./launch-token";
import { addLogin, publicOf, type Login } from "./logins";
import { marksOf, photoOf, photoSet } from "./photo";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW = 1_800_000_000_000, PIC = "data:image/webp;base64,AAAA", MARK = "data:image/png;base64,BBBB";
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => NOW, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const account = (email: string): Login => { const r = addLogin([], { email, name: "Ada Sample", role: "admin", password: "a-long-sample-password" }, [], []); if ("error" in r) throw new Error(r.error); return r.value[0]!; };
const claims = (over: Partial<Claims> = {}): Claims => ({ typ: "session", jti: "j1", sub: "login-ada@example.org", name: "Ada Sample", org: "alpha", perms: [], iat: NOW / 1000, exp: NOW / 1000 + 3600, ...over });
const req = (c: Claims, body?: unknown): HttpRequest => ({ method: body ? "POST" : "GET", headers: { cookie: sessionCookie(signToken(SECRETS.session, c), 3600).split(";")[0]! }, query: {}, body });

describe("a person's own profile photo", () => {
  it("is kept on their own account, in each organisation they belong to, and removed when sent empty", async () => {
    const d = deps();
    await d.store.putConfig("alpha", { ...defaultConfig(), logins: [account("ada@example.org"), account("bo@example.org")] });
    await d.store.putConfig("beta", { ...defaultConfig(), logins: [account("ada@example.org")] });
    const c = claims({ orgs: ["alpha", "beta"] });
    expect((await photoSet(req(c, { action: "photo-set", photo: PIC }), d)).status).toBe(200);
    expect((await d.store.getConfig("alpha"))!.logins!.map((l) => l.photo)).toEqual([PIC, undefined]); // nobody else's is touched
    expect((await d.store.getConfig("beta"))!.logins![0]!.photo).toBe(PIC);
    expect(await photoOf(d, c)).toBe(PIC);
    expect(publicOf((await d.store.getConfig("alpha"))!.logins![0]!).photo).toBe(PIC); // the Users page shows it
    await photoSet(req(c, { action: "photo-set", photo: "" }), d);
    expect(await photoOf(d, c)).toBe("");
    expect("photo" in (await d.store.getConfig("beta"))!.logins![0]!).toBe(false);
  });
  it("is refused when it is not a small picture, for a CRM sign-in, and for nobody", async () => {
    const d = deps();
    await d.store.putConfig("alpha", { ...defaultConfig(), logins: [account("ada@example.org")] });
    expect((await photoSet(req(claims(), { photo: "https://example.org/me.png" }), d)).body).toEqual({ error: "The photo must be a PNG, JPEG or WebP picture." });
    expect((await photoSet(req(claims({ sub: "crm-17" }), { photo: PIC }), d)).status).toBe(400);
    expect((await photoSet({ method: "POST", headers: {}, query: {}, body: { photo: PIC } }, d)).status).toBe(401);
  });
});

describe("who-am-I and the round pictures", () => {
  it("gives a person their photo, and a platform administrator the mark of each organisation that has one", async () => {
    const d = deps();
    await d.store.putConfig("_platform", { ...defaultConfig(), logins: [{ ...account("ada@example.org"), photo: PIC }] });
    await d.store.putConfig("alpha", { ...defaultConfig(), orgProfile: { country: "United Kingdom", currency: "GBP", mark: MARK } });
    await d.store.putConfig("beta", defaultConfig());
    const me = (await handleMe(req(claims({ platform: true, org: "alpha" })), d)).body as { photo?: string; orgs?: string[]; orgMarks?: Record<string, string> };
    expect(me.photo).toBe(PIC);
    expect(me.orgs).toEqual(["alpha", "beta"]);
    expect(me.orgMarks).toEqual({ alpha: MARK });
    expect(await marksOf(d, ["alpha", "beta", "nowhere"])).toEqual({ alpha: MARK });
  });
});

describe("an organisation's mark", () => {
  const typed = { name: "Sample Relief", country: "United Kingdom", currency: "GBP" };
  it("is saved with the logo, kept when not sent, and goes when the logo goes", () => {
    const logo = "data:image/png;base64,CCCC";
    const first = cleanProfile({ ...typed, logo, mark: MARK });
    if ("error" in first) throw new Error(first.error);
    expect(first.profile.mark).toBe(MARK);
    const again = cleanProfile(typed, first.profile);
    expect("profile" in again && again.profile.mark).toBe(MARK);
    const gone = cleanProfile({ ...typed, logo: "" }, first.profile);
    expect("profile" in gone && gone.profile.mark).toBeUndefined();
    expect(cleanProfile({ ...typed, logo, mark: "not a picture" })).toEqual({ error: "The logo must be a PNG, JPEG or WebP picture." });
  });
});

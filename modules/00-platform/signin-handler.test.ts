/**
 * signin-handler.test.ts
 *
 * What it does: tests the email and password sign-in and the test accounts (DECISIONS 250): the account signs in as exactly what it was made as, a wrong email and a wrong password look the same, passwords are never kept or listed, only settings staff manage accounts, and a partner account sees only its partner.
 * Invented people. Who calls it: vitest. Depends on: signin-handler.ts and handlers.ts.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { handleConfig, handleMe, handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { handleSignIn } from "./signin-handler";
import { withMyOrgs } from "./one-person";
import { hashPassword } from "./logins";
import { addBeneficiary, emptyRegister } from "../07-beneficiaries/beneficiaries";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => 1_800_000_000_000, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const post = (body: unknown, headers: Record<string, string> = {}): HttpRequest => ({ method: "POST", query: {}, headers, body });
const as = (cookie: string, over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: { cookie }, ...over });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;

let d: Deps;
let owner: string;
beforeEach(async () => {
  d = deps();
  let register = emptyRegister();
  for (const [name, partnerId] of [["Amina Khan", "p1"], ["Bilal Ahmed", "p2"]] as const) {
    const r = addBeneficiary(register, "person", { name, partnerId, idNumber: `B-${name}` }, false, "2026-11-01");
    if ("error" in r) throw new Error(r.error);
    register = r.value;
  }
  await d.store.putConfig("mwf", { ...defaultConfig(), beneficiaries: register, projects: [{ id: "p1", name: "Alpha Trust" }, { id: "p2", name: "Beta Trust" }] as never, giftProjects: [{ id: "g1", name: "One", crmNames: [], partnerIds: ["p1"] }] as never });
  // The first administrator of the organisation is an account made by the command line (scripts/create-account.mjs); here it is put straight into the store.
  await d.store.putConfig("mwf", { ...(await d.store.getConfig("mwf"))!, logins: [{ email: "owner@alpha.org", name: "Owner", role: "admin", hash: hashPassword("a-long-owner-password") }] } as never);
  owner = cookieOf(await handleSignIn(post({ email: "owner@alpha.org", password: "a-long-owner-password" }), d));
});

// A request made by a signed-in person: the cookie goes in the headers.
const by = (cookie: string, body: unknown): HttpRequest => ({ ...post(body), headers: { cookie } });
const agentCookie = async (): Promise<string> => { const c = (await d.store.getConfig("mwf"))!; await d.store.putConfig("mwf", { ...c, logins: [...(c.logins ?? []), { email: "agent@alpha.org", name: "Agent", role: "agent", hash: hashPassword("a-long-agent-password") }] } as never); return cookieOf(await handleSignIn(post({ email: "agent@alpha.org", password: "a-long-agent-password" }), d)); }; // a person without the settings permission
const add = (over: Record<string, unknown> = {}) => handleSignIn(by(owner, { action: "login-add", email: "Sara@Alpha.org", name: "Sara", role: "partner", partnerId: "p1", password: "correct horse battery", ...over }), d);

describe("accounts", () => {
  it("only a person who may change settings can add or remove an account", async () => {
    expect((await handleSignIn(post({ action: "login-add", email: "a@b.org" }), d)).status).toBe(401);
    const agent = await agentCookie();
    expect((await handleSignIn(by(agent, { action: "login-add", email: "a@b.org", name: "A", role: "admin", password: "long enough pw" }), d)).status).toBe(403);
  });

  it("sends a form post from a signed-out or unauthorised person back with a plain sentence, not raw text", async () => {
    const form = { "content-type": "application/x-www-form-urlencoded" };
    const out = await handleSignIn(post({ action: "login-add", email: "a@b.org" }, form), d);
    expect([out.status, out.headers?.["location"]]).toEqual([302, "/app/?account=Your%20sign-in%20has%20run%20out%20(it%20lasts%20one%20hour).%20Sign%20in%20again."]);
    const agent = await agentCookie();
    const no = await handleSignIn({ ...post({ action: "login-add" }, form), headers: { ...form, cookie: agent } }, d);
    expect(no.headers?.["location"]).toContain("not%20allowed");
  });

  it("checks the email, name, password length, partner and duplicates, saying what to fix", async () => {
    expect(((await add({ email: "not-an-email" })).body as { error: string }).error).toContain("valid email");
    expect(((await add({ password: "short" })).body as { error: string }).error).toContain("at least 12");
    expect(((await add({ partnerId: "nobody" })).body as { error: string }).error).toContain("partner");
    expect(((await add({ role: "king" })).body as { error: string }).error).toContain("signs in as");
    expect((await add()).status).toBe(200);
    expect(((await add({ email: "sara@alpha.org" })).body as { error: string }).error).toContain("already");
  });

  it("keeps only a hash and never lists or sends the password", async () => {
    await add();
    const saved = JSON.stringify((await d.store.getConfig("mwf"))?.logins);
    expect(saved).not.toContain("correct horse");
    expect(saved).toContain("scrypt$");
    const me = JSON.stringify((await handleMe(as(owner), d)).body);
    expect(me).toContain("sara@alpha.org");
    expect(me).not.toMatch(/hash|scrypt|correct horse/);
  });

  it("removes an account, which then cannot sign in", async () => {
    await add();
    await handleSignIn(by(owner, { action: "login-remove", email: "sara@alpha.org" }), d);
    expect((await handleSignIn(post({ email: "sara@alpha.org", password: "correct horse battery" }), d)).status).toBe(401);
  });
});

describe("signing in with an email", () => {
  it("signs a partner account in as that partner only", async () => {
    await add();
    const r = await handleSignIn(post({ email: " SARA@alpha.org ", password: "correct horse battery" }), d);
    expect(r.status).toBe(200);
    const c = cookieOf(r);
    expect((await handleMe(as(c), d)).body).toMatchObject({ name: "Sara", partner: "p1", perms: ["outcomes.access", "outcomes.partner", "outcomes.partner_field", "outcomes.partner_manage", "outcomes.partner_users"] }); // a partner account made before roles is its Administrator (DECISIONS 421)
    const body = (await handleOutcomes(as(c), d)).body as { beneficiaries: { name: string }[] };
    expect(body.beneficiaries.map((b) => b.name)).toEqual(["Amina Khan"]);
    expect((await handleConfig(as(c), d)).status).toBe(403);
  });

  it("signs a staff account in with that role's permissions and no more", async () => {
    await add({ email: "viewer@mwf.org", role: "viewer", partnerId: "" });
    const c = cookieOf(await handleSignIn(post({ email: "viewer@mwf.org", password: "correct horse battery" }), d));
    expect((await handleMe(as(c), d)).body).toMatchObject({ perms: ["outcomes.access", "outcomes.dashboards"] });
    // Rule (DECISIONS 379): the Dashboard needs the setup to count its figures, so it may be read, but never changed.
    expect((await handleConfig(as(c), d)).status).toBe(200);
    expect((await handleConfig({ ...as(c), method: "PUT", body: { categories: [], itemMap: {} } }, d)).status).toBe(403);
  });

  it("answers a wrong password and an unknown email the same way", async () => {
    await add();
    const wrong = await handleSignIn(post({ email: "sara@alpha.org", password: "not the password" }), d);
    const unknown = await handleSignIn(post({ email: "ghost@alpha.org", password: "correct horse battery" }), d);
    expect([wrong.status, wrong.body]).toEqual([unknown.status, unknown.body]);
    expect(wrong.status).toBe(401);
  });

  it("sends a form post back to the app, or to the sign-in screen with a note when it fails", async () => {
    await add();
    const form = { "content-type": "application/x-www-form-urlencoded" };
    expect((await handleSignIn(post({ email: "sara@alpha.org", password: "correct horse battery" }, form), d)).headers?.["location"]).toBe("/app/");
    expect((await handleSignIn(post({ email: "sara@alpha.org", password: "nope" }, form), d)).headers?.["location"]).toBe("/app/?signin=wrong-login");
  });

  it("has no passphrase sign-in: a passphrase is not a way in (decision 334)", async () => {
    expect((await handleSignIn(post({ passphrase: "a-long-owner-passphrase" }), d)).status).toBe(400);
    expect((await handleSignIn(post({ passphrase: "wrong", role: "admin" }), d)).status).toBe(400);
  });
});

describe("switching between the staff view and a partner's view (DECISIONS 255)", () => {
  const switchTo = (cookie: string, partner: string) => handleSignIn(by(cookie, { action: "view-as", partner }), d);

  it("lets a person who may change settings look at the app as a partner, and come back with one press", async () => {
    const me = (await handleMe(as(owner), d)).body as { partners?: { id: string }[]; canReturn?: boolean };
    expect(me.partners?.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(me.canReturn).toBeUndefined();

    const r = await switchTo(owner, "p1");
    expect(r.status).toBe(200);
    const asPartner = cookieOf(r);
    expect((await handleMe(as(asPartner), d)).body).toMatchObject({ partner: "p1", canReturn: true, perms: ["outcomes.access", "outcomes.partner", "outcomes.partner_field", "outcomes.partner_manage", "outcomes.partner_users"] }); // the partner's Administrator (DECISIONS 421)
    const slice = (await handleOutcomes(as(asPartner), d)).body as { beneficiaries: { name: string }[] };
    expect(slice.beneficiaries.map((b) => b.name)).toEqual(["Amina Khan"]); // only that partner's own data
    expect((await handleConfig(as(asPartner), d)).status).toBe(403); // no staff access while looking as a partner

    const back = cookieOf(await switchTo(asPartner, ""));
    const staff = (await handleMe(as(back), d)).body as { perms: string[]; canReturn?: boolean; partner?: string };
    expect(staff.partner).toBeUndefined();
    expect(staff.canReturn).toBeUndefined();
    expect(staff.perms).toContain("outcomes.settings");
  });

  it("keeps the same expiry, so switching never lengthens a sign-in", async () => {
    const before = ((await handleMe(as(owner), d)).body as { expiresAt: number }).expiresAt;
    const during = ((await handleMe(as(cookieOf(await switchTo(owner, "p2"))), d)).body as { expiresAt: number }).expiresAt;
    expect(during).toBe(before);
  });

  it("is refused for a person who may not change settings, for a partner that does not exist, and from a partner's own sign-in", async () => {
    const agent = await agentCookie();
    expect((await switchTo(agent, "p1")).status).toBe(403);
    expect((await switchTo(owner, "nobody")).status).toBe(400);
    await add({ email: "sara@alpha.org" });
    const own = cookieOf(await handleSignIn(post({ email: "sara@alpha.org", password: "correct horse battery" }), d));
    expect((await switchTo(own, "p2")).status).toBe(403); // a real partner cannot look at another
    expect((await switchTo(own, "")).status).toBe(400); // and has no staff view to go back to
    expect((await handleSignIn(post({ action: "view-as", partner: "p1" }), d)).status).toBe(401);
  });

  it("does not offer the switch to a partner's own sign-in", async () => {
    await add({ email: "sara@alpha.org" });
    const own = cookieOf(await handleSignIn(post({ email: "sara@alpha.org", password: "correct horse battery" }), d));
    const me = (await handleMe(as(own), d)).body as { partners?: unknown; canReturn?: unknown };
    expect(me.partners).toBeUndefined();
    expect(me.canReturn).toBeUndefined();
  });
});

describe("the platform administrator signs in on the same screen (decision 333)", () => {
  const platformLogin = (email: string, password: string, over: Record<string, unknown> = {}) => ({ email, name: "Pat Platform", role: "platform", hash: hashPassword(password), ...over });
  const putPlatform = (logins: unknown[]) => d.store.putConfig("_platform", { ...defaultConfig(), logins } as never);
  const signIn = (email: string, password: string) => handleSignIn(post({ email, password }), d);

  it("signs in with an email and password, holds every permission, and is told it may switch organisation", async () => {
    await d.store.putConfig("beta", { ...defaultConfig() });
    await putPlatform([platformLogin("pat@platform.org", "a-long-platform-password")]);
    const r = await signIn("pat@platform.org", "a-long-platform-password");
    expect(r.status).toBe(200);
    const me = (await handleMe(as(cookieOf(r)), d)).body as { platform: boolean; orgs: string[]; org: string; perms: string[] };
    expect(me.platform).toBe(true);
    expect(me.orgs.sort()).toEqual(["beta", "mwf"]); // every organisation, never the reserved place itself
    expect(me.org).toBe("mwf"); // opens the owner's organisation; the platform console is the Platform settings button
    expect(me.perms.length).toBeGreaterThan(5);
  });

  it("is still a platform administrator after looking at the app as a partner and coming back", async () => {
    await d.store.putConfig("beta", { ...defaultConfig(), projects: [{ id: "p1", name: "Partner One" }] } as never);
    await putPlatform([platformLogin("pat@platform.org", "a-long-platform-password")]);
    const inBeta = cookieOf(await handleSignIn(by(cookieOf(await signIn("pat@platform.org", "a-long-platform-password")), { action: "switch-org", org: "beta" }), d));
    const asPartner = cookieOf(await handleSignIn(by(inBeta, { action: "view-as", partner: "p1" }), d));
    expect(((await handleMe(as(asPartner), d)).body as { platform?: boolean }).platform).toBeUndefined(); // the partner view itself never carries it
    const back = (await handleMe(as(cookieOf(await handleSignIn(by(asPartner, { action: "view-as", partner: "" }), d))), d)).body as { platform?: boolean; org: string };
    expect(back).toMatchObject({ platform: true, org: "beta" }); // so Platform settings is still offered
  });

  it("switches organisation in one step, keeps the same person, and leaves a note in that organisation's change log", async () => {
    await d.store.putConfig("beta", { ...defaultConfig() });
    await putPlatform([platformLogin("pat@platform.org", "a-long-platform-password")]);
    const c = cookieOf(await signIn("pat@platform.org", "a-long-platform-password"));
    const sw = await handleSignIn(by(c, { action: "switch-org", org: "beta" }), d);
    expect(sw.status).toBe(200);
    const me = (await handleMe(as(cookieOf(sw)), d)).body as { org: string; platform: boolean; name: string };
    expect(me).toMatchObject({ org: "beta", platform: true, name: "Pat Platform" });
    expect((await d.store.listChanges("beta", 50)).some((x) => x.by === "Pat Platform (platform)" && x.action === "platform-enter")).toBe(true);
    expect((await handleSignIn(by(c, { action: "switch-org", org: "nowhere" }), d)).status).toBe(400);
    // the platform console is the reserved place: a platform administrator may go there and back, and from there no organisation's data can be reached
    const pf = cookieOf(await handleSignIn(by(c, { action: "switch-org", org: "_platform" }), d));
    expect(((await handleMe(as(pf), d)).body as { org: string; orgs: string[] }).org).toBe("_platform");
    expect((await handleOutcomes(as(pf), d)).status).toBe(403);
    expect((await handleConfig(as(pf), d)).status).toBe(403);
  });

  it("is refused to everyone else: an organisation's own administrator cannot switch organisation", async () => {
    expect((await handleSignIn(by(owner, { action: "switch-org", org: "mwf" }), d)).status).toBe(403);
  });

  it("makes nobody a platform administrator but an account kept in the reserved place", async () => {
    // an organisation's own config says role platform, but it is not in the reserved place, so it is refused
    await d.store.putConfig("mwf", { ...(await d.store.getConfig("mwf"))!, logins: [platformLogin("fake@alpha.org", "a-long-fake-password-1")] } as never);
    expect((await signIn("fake@alpha.org", "a-long-fake-password-1")).status).toBe(401);
    // and an organisation's administrator cannot make one through the accounts page
    const add = await handleSignIn(by(owner, { action: "login-add", email: "x@alpha.org", name: "X", role: "platform", password: "a-long-password-123" }), d);
    expect(add.status).toBe(400);
  });

  it("looks at every organisation, so a person of a second organisation signs in on the same screen", async () => {
    await d.store.putConfig("beta", { ...defaultConfig(), logins: [{ email: "ben@beta.org", name: "Ben", role: "viewer", hash: hashPassword("a-long-beta-password-1") }] } as never);
    const r = await signIn("ben@beta.org", "a-long-beta-password-1");
    expect(r.status).toBe(200);
    expect(((await handleMe(as(cookieOf(r)), d)).body as { org: string }).org).toBe("beta");
  });

  describe("the platform console", () => {
    const pfCookie = async () => {
      await putPlatform([platformLogin("pat@platform.org", "a-long-platform-password")]);
      const c = cookieOf(await signIn("pat@platform.org", "a-long-platform-password"));
      return cookieOf(await handleSignIn(by(c, { action: "switch-org", org: "_platform" }), d));
    };
    it("lists the organisations with counts and features, and no gift or person", async () => {
      await d.store.putConfig("beta", { ...defaultConfig(), orgName: "Beta Trust", orgKind: "test", logins: [{ email: "b@beta.org", name: "B", role: "viewer", hash: "x" }] } as never);
      const r = await handleSignIn(by(await pfCookie(), { action: "platform-orgs" }), d);
      const orgs = (r.body as { orgs: { id: string; name: string; kind: string; users: number; features: Record<string, boolean> }[] }).orgs;
      expect(orgs.map((o) => o.id).sort()).toEqual(["beta", "mwf"]);
      expect(orgs.find((o) => o.id === "beta")).toMatchObject({ name: "Beta Trust", kind: "test", users: 1 });
      expect(orgs[0]?.features).toMatchObject({ home: true });
      expect(JSON.stringify(r.body)).not.toMatch(/hash|supporter|beneficiar/i);
    });
    it("makes an organisation with its first administrator, who can then sign in", async () => {
      const pf = await pfCookie();
      const made = await handleSignIn(by(pf, { action: "platform-create-org", id: "alpha", name: "Alpha Trust", kind: "test", adminName: "Ada", adminEmail: "ada@alpha.org", adminPassword: "a-long-temporary-pass" }), d);
      expect(made.status).toBe(200);
      const cfg = (await d.store.getConfig("alpha"))!;
      expect(cfg).toMatchObject({ orgName: "Alpha Trust", orgKind: "test", crm: { kind: "upload" } });
      expect(JSON.stringify(cfg.logins)).not.toContain("a-long-temporary-pass"); // only a hash
      const ada = await signIn("ada@alpha.org", "a-long-temporary-pass");
      expect(((await handleMe(as(cookieOf(ada)), d)).body as { org: string; orgKind: string }).org).toBe("alpha");
      expect((await d.store.listChanges("alpha", 10)).some((x) => x.by === "Pat Platform (platform)")).toBe(true);
    });
    it("refuses a bad or used short code, a short password and a reserved name", async () => {
      const pf = await pfCookie();
      const make = (over: Record<string, unknown>) => handleSignIn(by(pf, { action: "platform-create-org", id: "gamma", name: "G", kind: "production", adminName: "A", adminEmail: "a@g.org", adminPassword: "a-long-temporary-pass", ...over }), d);
      expect((await make({ id: "_platform" })).status).toBe(400);
      expect((await make({ id: "Bad Code!" })).status).toBe(400);
      expect((await make({ id: "mwf" })).status).toBe(400); // already used
      expect((await make({ adminPassword: "short" })).status).toBe(400);
      expect((await make({ adminEmail: "nope" })).status).toBe(400);
      expect((await make({})).status).toBe(200);
    });
    it("switches a feature for another organisation and logs it there", async () => {
      const pf = await pfCookie();
      const r = await handleSignIn(by(pf, { action: "platform-feature", org: "mwf", id: "automation", on: false }), d);
      expect(r.status).toBe(200);
      expect((await d.store.getConfig("mwf"))!.features).toEqual({ automation: false });
      expect((await d.store.listChanges("mwf", 10)).some((x) => x.action === "platform-feature")).toBe(true);
      expect((await handleSignIn(by(pf, { action: "platform-feature", org: "mwf", id: "invented", on: true }), d)).status).toBe(400);
    });
    it("shows one organisation's people without any password or hash, renames it, moves it between Stage and Live by the rules, and keeps a platform log", async () => {
      await d.store.putConfig("beta", { ...defaultConfig(), logins: [{ email: "b@beta.org", name: "Bea", role: "manager", hash: "scrypt$secret$secret" }] } as never);
      const pf = await pfCookie();
      const people = await handleSignIn(by(pf, { action: "platform-people", org: "beta" }), d);
      expect((people.body as { people: unknown[] }).people).toEqual([{ email: "b@beta.org", name: "Bea", role: "manager" }]);
      expect(JSON.stringify(people.body)).not.toContain("secret");
      expect((await handleSignIn(by(pf, { action: "platform-people", org: "_platform" }), d)).status).toBe(400);
      // Rule (DECISIONS 469): a Live organisation may be moved to Stage, never to Sandbox; a Stage goes live only by the deliberate step.
      expect((await handleSignIn(by(pf, { action: "platform-update-org", org: "beta", name: "Beta Trust", kind: "test" }), d)).status).toBe(400);
      const upd = await handleSignIn(by(pf, { action: "platform-update-org", org: "beta", name: "  Beta   Trust ", kind: "stage" }), d);
      expect((upd.body as { orgs: { id: string; name: string; kind: string }[] }).orgs.find((o) => o.id === "beta")).toMatchObject({ name: "Beta Trust", kind: "stage" });
      expect((await handleSignIn(by(pf, { action: "platform-update-org", org: "beta", name: "Beta Trust", kind: "production" }), d)).status).toBe(400);
      const live = await handleSignIn(by(pf, { action: "platform-update-org", org: "beta", name: "Beta Trust", kind: "production", makeLive: true }), d);
      expect((live.body as { orgs: { id: string; kind: string }[] }).orgs.find((o) => o.id === "beta")).toMatchObject({ kind: "production" });
      await handleSignIn(by(pf, { action: "platform-update-org", org: "beta", name: "Beta Trust", kind: "stage" }), d);
      expect((await handleSignIn(by(pf, { action: "platform-update-org", org: "beta", name: "  ", kind: "stage" }), d)).status).toBe(400);
      const log = (await handleSignIn(by(pf, { action: "platform-log" }), d)).body as { log: { by: string; note: string }[] };
      expect(log.log[0]).toMatchObject({ by: "Pat Platform (platform)" });
      expect(log.log.some((e) => e.note.includes("beta:"))).toBe(true);
      const admins = (await handleSignIn(by(pf, { action: "platform-admins" }), d)).body as { admins: { email: string }[] };
      expect(admins.admins).toEqual([{ email: "pat@platform.org", name: "Pat Platform" }]);
      expect(JSON.stringify(admins)).not.toMatch(/hash|scrypt/);
    });
    it("is closed to everyone who is not a platform administrator", async () => {
      expect((await handleSignIn(by(owner, { action: "platform-orgs" }), d)).status).toBe(403);
      expect((await handleSignIn(by(owner, { action: "platform-create-org", id: "x1" }), d)).status).toBe(403);
    });
  });
});

describe("the Users page actions (decision 338)", () => {
  const act = (body: Record<string, unknown>, cookie = owner) => handleSignIn(by(cookie, body), d);
  const signIn = (email: string, password: string) => handleSignIn(post({ email, password }), d);

  it("makes a new partner or funder together with its administrator, and lists it where it belongs (DECISIONS 421)", async () => {
    expect((await act({ action: "user-add", email: "head@newtrust.example", name: "Head", role: "partner", access: "admin", newOrgName: "New Trust", password: "a-temporary-pass-12" })).status).toBe(200);
    expect((await act({ action: "user-add", email: "fin@newfund.example", name: "Fin", role: "funder", access: "admin", newOrgName: "New Fund", newOrgCurrency: "CAD", password: "a-temporary-pass-12" })).status).toBe(200);
    const c = (await d.store.getConfig("mwf"))!;
    const partner = (c.projects ?? []).find((p) => p.name === "New Trust");
    const funder = (c.proposals?.funders as { id: string; name: string; currency: string }[]).find((f) => f.name === "New Fund");
    expect([partner?.status, funder?.currency]).toEqual(["pending", "CAD"]);
    expect(c.logins!.filter((l) => l.email.endsWith(".example")).map((l) => [l.email, l.role, l.partnerId ?? l.funderId, l.access])).toEqual([["head@newtrust.example", "partner", partner!.id, "admin"], ["fin@newfund.example", "funder", funder!.id, "admin"]]);
    expect((await act({ action: "user-add", email: "x@newtrust.example", name: "X", role: "partner", access: "admin", newOrgName: "New Trust", password: "a-temporary-pass-12" })).status).toBe(400); // the same name twice is refused
  });
  it("adds a person with a temporary password they must change before anything else, then they choose their own", async () => {
    expect((await act({ action: "user-add", email: "tim@alpha.org", name: "Tim", role: "agent", password: "a-temporary-pass-12" })).status).toBe(200);
    const c = cookieOf(await signIn("tim@alpha.org", "a-temporary-pass-12"));
    expect(((await handleMe(as(c), d)).body as { mustChange?: boolean }).mustChange).toBe(true);
    expect((await handleOutcomes(as(c), d)).status).toBe(403); // nothing else until the password is changed
    expect((await act({ action: "password-change", current: "a-temporary-pass-12", next: "tim-chose-this-one" }, c)).status).toBe(200);
    const fresh = cookieOf(await act({ action: "password-change", current: "a-temporary-pass-12", next: "tim-chose-this-one" }, c)); void fresh;
    const c2 = cookieOf(await signIn("tim@alpha.org", "tim-chose-this-one"));
    expect(((await handleMe(as(c2), d)).body as { mustChange?: boolean }).mustChange).toBeUndefined();
    expect((await handleOutcomes(as(c2), d)).status).toBe(200);
  });

  it("records the last sign-in, shows it to the administrator, and a switched-off person cannot sign in", async () => {
    await act({ action: "user-add", email: "tim@alpha.org", name: "Tim", role: "agent", password: "a-temporary-pass-12" });
    await signIn("tim@alpha.org", "a-temporary-pass-12");
    const me = (await handleMe(as(owner), d)).body as { logins: { email: string; lastSignIn?: string; active: boolean }[] };
    expect(me.logins.find((l) => l.email === "tim@alpha.org")?.lastSignIn).toBeTruthy();
    expect((await act({ action: "user-active", email: "tim@alpha.org", active: false })).status).toBe(200);
    expect((await signIn("tim@alpha.org", "a-temporary-pass-12")).status).toBe(401);
    expect((await act({ action: "user-active", email: "tim@alpha.org", active: true })).status).toBe(200);
    expect((await signIn("tim@alpha.org", "a-temporary-pass-12")).status).toBe(200);
  });

  it("changes a role, sets a temporary password, and removes a person", async () => {
    await act({ action: "user-add", email: "tim@alpha.org", name: "Tim", role: "agent", password: "a-temporary-pass-12" });
    expect((await act({ action: "user-update", email: "tim@alpha.org", name: "Tim T", role: "manager" })).status).toBe(200);
    expect((await act({ action: "user-reset", email: "tim@alpha.org", password: "short" })).status).toBe(400);
    expect((await act({ action: "user-reset", email: "tim@alpha.org", password: "another-temporary-1" })).status).toBe(200);
    expect((await signIn("tim@alpha.org", "another-temporary-1")).status).toBe(200);
    expect((await act({ action: "user-remove", email: "tim@alpha.org" })).status).toBe(200);
    expect((await signIn("tim@alpha.org", "another-temporary-1")).status).toBe(401);
  });

  it("does not let an administrator change or remove their own account, or the last administrator", async () => {
    expect((await act({ action: "user-active", email: "owner@alpha.org", active: false })).status).toBe(400);
    expect((await act({ action: "user-update", email: "owner@alpha.org", role: "agent" })).status).toBe(400);
    expect((await act({ action: "user-remove", email: "owner@alpha.org" })).status).toBe(400);
  });

  it("is closed to someone without the settings permission, and refuses a wrong current password", async () => {
    const agent = await agentCookie();
    expect((await act({ action: "user-add", email: "x@alpha.org", name: "X", role: "agent", password: "a-temporary-pass-12" }, agent)).status).toBe(403);
    expect((await act({ action: "password-change", current: "not-the-password", next: "a-brand-new-password" }, agent)).status).toBe(400);
  });
});

describe("one person in several organisations (decision 473)", () => {
  const withMe = withMyOrgs(handleMe);
  const meOf = async (cookie: string) => (await withMe(as(cookie), d)).body as { org: string; orgs?: string[]; orgLabels?: Record<string, string>; perms: string[] };
  beforeEach(async () => {
    await d.store.putConfig("second", { ...defaultConfig(), orgName: "Second Trust", logins: [] } as never);
    await d.store.putConfig("third", { ...defaultConfig(), orgName: "Third Trust", logins: [{ email: "owner@alpha.org", name: "Owner", role: "admin", hash: hashPassword("a-different-long-password") }] } as never);
  });
  const addToSecond = async () => {
    // An administrator of Second adds the person by email, typing no password: they already use OUTCOMES.
    await d.store.putConfig("second", { ...(await d.store.getConfig("second"))!, logins: [{ email: "boss@second.org", name: "Boss", role: "admin", hash: hashPassword("the-boss-long-password") }] } as never);
    const boss = cookieOf(await handleSignIn(post({ email: "boss@second.org", password: "the-boss-long-password" }), d));
    return handleSignIn(by(boss, { action: "user-add", email: "owner@alpha.org", name: "Owner", role: "manager", password: "" }), d);
  };

  it("adds a person who already uses Amal Platform without a password, and does not make them change it", async () => {
    expect((await addToSecond()).status).toBe(200);
    const made = (await d.store.getConfig("second"))!.logins!.find((l) => l.email === "owner@alpha.org")!;
    expect(made.mustChange).toBeUndefined();
    expect(made.hash).toBe((await d.store.getConfig("mwf"))!.logins![0]!.hash);
  });
  it("signs them in once, lists the organisations their password opens by name, and leaves out one with another password", async () => {
    await addToSecond();
    const me = await meOf(cookieOf(await handleSignIn(post({ email: "owner@alpha.org", password: "a-long-owner-password" }), d)));
    expect(me.orgs).toEqual(["mwf", "second"]);
    expect(me.orgLabels).toMatchObject({ second: "Second Trust" });
  });
  it("lets them switch to another of their organisations, with the role that one gives them", async () => {
    await addToSecond();
    const here = cookieOf(await handleSignIn(post({ email: "owner@alpha.org", password: "a-long-owner-password" }), d));
    const moved = await handleSignIn(by(here, { action: "switch-org", org: "second" }), d);
    expect(moved.status).toBe(200);
    const me = await meOf(cookieOf(moved));
    expect(me.org).toBe("second");
    expect(me.perms).not.toEqual((await meOf(here)).perms); // a manager there, an administrator at home
  });
  it("refuses a switch to an organisation that is not theirs, or where their account was switched off since", async () => {
    await addToSecond();
    const here = cookieOf(await handleSignIn(post({ email: "owner@alpha.org", password: "a-long-owner-password" }), d));
    expect((await handleSignIn(by(here, { action: "switch-org", org: "third" }), d)).status).toBe(403);
    const c = (await d.store.getConfig("second"))!;
    await d.store.putConfig("second", { ...c, logins: c.logins!.map((l) => (l.email === "owner@alpha.org" ? { ...l, active: false } : l)) });
    expect((await handleSignIn(by(here, { action: "switch-org", org: "second" }), d)).status).toBe(403);
  });
  it("changes the password in every organisation they signed in to, so one password still opens them all", async () => {
    await addToSecond();
    const here = cookieOf(await handleSignIn(post({ email: "owner@alpha.org", password: "a-long-owner-password" }), d));
    expect((await handleSignIn(by(here, { action: "password-change", current: "a-long-owner-password", next: "a-brand-new-long-password" }), d)).status).toBe(200);
    const again = await meOf(cookieOf(await handleSignIn(post({ email: "owner@alpha.org", password: "a-brand-new-long-password" }), d)));
    expect(again.orgs).toEqual(["mwf", "second"]);
  });
  it("leaves a person with one organisation exactly as before", async () => {
    const me = await meOf(owner);
    expect(me.orgs).toBeUndefined();
  });
});

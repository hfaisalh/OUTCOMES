/**
 * signin-handler.ts
 *
 * What it does: POST /api/owner-login (DECISIONS 250, 333, 334), the one address for signing in and for the accounts (the host allows only 12 functions). Three things arrive here: (1) an email and password, which sign in as that account and as nothing else, for a platform administrator and for every organisation's people alike; (2) `action` login-add or login-remove, which manage an organisation's accounts and need the settings permission, and `switch-org` and `view-as`, which change what a person looks at; (3) nothing else: there is no passphrase sign-in.
 * Who calls it: api/owner-login.ts and the tests. Depends on: logins.ts, launch-token.ts, http.ts, store.ts and the owner sign-in in handlers.ts.
 * Rules: an account signs in only to the organisation that holds it. A wrong email and a wrong password give the same answer. A plain form post gets redirects, a script gets JSON.
 */

import { alsoIn, knownHash, samePasswordIn, switchOwn } from "./one-person.js";
import { kindLabel, kindMove, kindOf } from "../20-platform/org-kinds.js";
import { relationLabel, relationOf } from "../20-platform/org-relations.js";
import { orgMetrics } from "../20-platform/org-metrics.js";
import { partnerPermsFor } from "../13-partner-portal/partner-access.js";
import { addProject } from "../06-projects/structure.js";
import { addFunder } from "../29-proposals/funders.js";
import { emptyProposals, type Proposals } from "../29-proposals/types.js";
import { funderPermsFor } from "../29-proposals/funder-access.js";
import { accountLimit, callerOf, signInLimit, tooMany } from "./guard.js";
import { PERMISSIONS as P } from "../../app/menu.js";
import { addLogin, changeOwnPassword, findLogin, PLATFORM_ORG, removeLoginSafely, resetPassword, sessionPartsFor, setActive, updateLogin } from "./logins.js";
import { sessionCookie, sessionFrom, SESSION_SECONDS, signToken, type Claims } from "./launch-token.js";
import { defaultConfig, type OrgConfig } from "./store.js";
import { DEMO_ORG, OWNER_ORG } from "./handlers.js";
import { resolvedFeatures, setFeature } from "../20-platform/features.js";
import { layersOf, orgPrivilegesApi, privilegesApi, withException } from "./privileges-handler.js";
import { linksApi, superOrgApi, switchSide } from "./super-handler.js";
import { deleteOrgApi, linkedSandboxes } from "./org-delete-handler.js";
import { worldApi } from "./world-handler.js";
import { addedIdsOf, adminOnly } from "../30-privileges/role-sets.js";
import { json, need, nowSeconds, sessionOf, text, withConflictRetry, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { orgCode } from "../20-platform/org-code.js";
import { photoSet } from "./photo.js";

const isForm = (req: HttpRequest): boolean => (req.headers["content-type"] ?? "").includes("application/x-www-form-urlencoded");
const back = (to: string): HttpResponse => ({ status: 302, headers: { location: to, "cache-control": "no-store" } });

// --- Manage the accounts (settings permission) ---
async function manage(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const a = need(req, d, P.settings);
  if ("response" in a) {
    // Rule: a person who pressed a button on the page is sent back with a plain sentence, never shown the server's raw answer.
    if (!isForm(req)) return a.response;
    const why = a.response.status === 401 ? "Your sign-in has run out (it lasts one hour). Sign in again." : "Your account is not allowed to change sign-in accounts.";
    return back(`/app/?account=${encodeURIComponent(why)}`);
  }
  const b = (req.body ?? {}) as Record<string, unknown>;
  const config = (await d.store.getConfig(a.claims.org)) ?? defaultConfig();
  const existing = config.logins ?? [];
  let next = existing;
  let error = "", note = ""; // note: a sentence for the change log, written once the change is saved
  const partnerIds = (config.projects ?? []).map((p) => p.id);
  const funderIds = ((config.proposals?.funders ?? []) as { id: string }[]).map((f) => f.id); // a funder account belongs to a funder that exists (DECISIONS 417)
  const layers = await layersOf(d, config), added = addedIdsOf(...layers); // the added roles a person can be given (DECISIONS 430)
  const self = a.claims.sub === `login-${typeof b["email"] === "string" ? b["email"].trim().toLowerCase() : ""}`;
  const has = b["action"] === "login-add" || b["action"] === "user-add" ? await knownHash(d.store, b["email"]) : undefined; // they already use OUTCOMES: no new password (DECISIONS 473)
  if (b["action"] === "login-add") {
    const r = addLogin(existing, { email: b["email"], name: b["name"], role: b["role"], partnerId: b["partnerId"], funderId: b["funderId"], access: b["access"], password: b["password"] }, partnerIds, funderIds, added, has);
    if ("error" in r) error = r.error; else next = r.value;
  } else if (b["action"] === "user-add") {
    // Rule (DECISIONS 421): adding a partner's or funder's person may make the partner or funder too, from its name. The record is the one source: it then appears in Partners or Funders for the rest of its setup.
    const made = typeof b["newOrgName"] === "string" && b["newOrgName"].trim() !== "" ? newOrgFor(config, String(b["role"]), b["newOrgName"], b["newOrgCurrency"]) : null;
    if (made && "error" in made) error = made.error;
    else {
      const cfg = made ? made.config : config;
      const r = addLogin(existing, { email: b["email"], name: b["name"], role: b["role"], partnerId: made?.partnerId ?? b["partnerId"], funderId: made?.funderId ?? b["funderId"], access: b["access"], password: b["password"] }, (cfg.projects ?? []).map((p) => p.id), ((cfg.proposals?.funders ?? []) as { id: string }[]).map((f) => f.id), added, has);
      // The Users page (DECISIONS 338): the password given is temporary, so the person must choose their own at the first sign-in.
      if ("error" in r) error = r.error; else { next = r.value.map((l) => (l.email === String(b["email"]).trim().toLowerCase() && !has ? { ...l, mustChange: true } : l)); if (made) Object.assign(config, made.config); }
    }
  } else if (self && ["login-remove", "user-update", "user-active", "user-reset", "user-exception"].includes(String(b["action"]))) error = "You cannot change your own account here. Ask another administrator, or use Change password in your account menu.";
  else if (b["action"] === "login-remove" || b["action"] === "user-remove") { const r = removeLoginSafely(existing, b["email"]); if ("error" in r) error = r.error; else next = r.value; }
  else if (b["action"] === "user-update") { const r = updateLogin(existing, b["email"], { name: b["name"], role: b["role"], partnerId: b["partnerId"], funderId: b["funderId"], access: b["access"] }, partnerIds, funderIds, added); if ("error" in r) error = r.error; else next = r.value; }
  else if (b["action"] === "user-active") { const r = setActive(existing, b["email"], b["active"]); if ("error" in r) error = r.error; else next = r.value; }
  else if (b["action"] === "user-exception") { const r = withException(existing, b, layers); if ("error" in r) error = r.error; else { next = r.value; note = r.note; } }
  else if (b["action"] === "user-reset") { const r = resetPassword(existing, b["email"], b["password"]); if ("error" in r) error = r.error; else next = r.value; }
  else return json(400, { error: "That request is not known." });
  if (error === "") await d.store.putConfig(a.claims.org, { ...config, logins: next }); // a new partner or funder made with the person is in config already
  if (error === "" && note) try { await d.store.addChanges(a.claims.org, [{ at: new Date(d.nowMs()).toISOString(), by: a.claims.name, action: "privileges", section: "privileges", key: "", change: "added", record: { note } }]); } catch (e) { console.error("exception not logged", e); }
  if (isForm(req)) return back(error === "" ? "/app/#settings" : `/app/?account=${encodeURIComponent(error)}#settings`);
  return error === "" ? json(200, { ok: true }) : json(400, { error });
}

// Makes the partner or funder a new person belongs to (DECISIONS 421), with the same rules as the Partners page and the funders window.
function newOrgFor(config: OrgConfig, role: string, name: unknown, currency: unknown): { config: OrgConfig; partnerId?: string; funderId?: string } | { error: string } {
  if (role === "partner") {
    const r = addProject(config.projects ?? [], String(name));
    if (r.error) return { error: r.error };
    const made = r.value[r.value.length - 1]!;
    return { config: { ...config, projects: r.value }, partnerId: made.id };
  }
  if (role === "funder") {
    const r = addFunder((config.proposals as Proposals | undefined) ?? emptyProposals(), { name, currency: typeof currency === "string" && currency.trim() !== "" ? currency : "GBP" });
    if ("error" in r) return r;
    return { config: { ...config, proposals: r.value.proposals }, funderId: r.value.id };
  }
  return { error: "Only a partner or a funder is made from here." };
}

// --- Sign in with an email and password ---
async function signInWithAccount(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const b = (req.body ?? {}) as Record<string, unknown>;
  // Rule (DECISIONS 291): wrong tries are counted for the address and for the email, and too many stop sign-in for a while.
  const addr = `login|${callerOf(req)}`;
  const acct = `acct|${typeof b["email"] === "string" ? b["email"].trim().toLowerCase().slice(0, 120) : ""}`;
  const now0 = d.nowMs();
  if (signInLimit.blocked(addr, now0) || accountLimit.blocked(acct, now0)) {
    const wait = Math.max(signInLimit.retrySeconds(addr, now0), accountLimit.retrySeconds(acct, now0));
    return isForm(req) ? back("/app/?signin=wait") : tooMany(wait);
  }
  // Rule (DECISIONS 333): the platform administrators are looked for first, then every organisation, so everyone signs in on this one screen. The demo organisation is only looked at when the test sign-in is on.
  const known = (await d.store.listOrgs()).filter((o) => o !== PLATFORM_ORG && (o !== DEMO_ORG || d.demoLogin));
  const orgs = [PLATFORM_ORG, ...new Set([OWNER_ORG, ...known])];
  const privileges = (await d.store.getConfig(PLATFORM_ORG))?.privileges; // Rule (DECISIONS 428): what each role holds is read at sign-in
  for (const org of orgs) {
    const config = await d.store.getConfig(org);
    const login = findLogin(config?.logins ?? [], b["email"], b["password"]);
    if (!login) continue;
    const parts0 = sessionPartsFor(login, privileges, config?.privileges); // the platform's roles, then this organisation's own (DECISIONS 430)
    if ((parts0.platform === true) !== (org === PLATFORM_ORG)) continue; // Rule: only the reserved platform place makes a platform administrator, and nothing else is kept there
    signInLimit.clear(addr);
    accountLimit.clear(acct);
    const now = nowSeconds(d);
    const parts = parts0, mine = parts.platform ? [] : await alsoIn(d.store, known, org, b["email"], b["password"]); // the person's other organisations (DECISIONS 473)
    // A platform administrator opens the first organisation it may switch to: the owner's, else the first there is.
    // A platform administrator opens the owner's organisation (else the first there is), as before, and reaches the platform console from the Platform settings button (DECISIONS 336).
    const home = parts.platform ? (known.includes(OWNER_ORG) || known.length === 0 ? OWNER_ORG : (known[0] as string)) : org;
    const claims: Claims = { typ: "launch", jti: d.newId(), sub: `login-${login.email}`, name: login.name, org: home, perms: parts.perms, ...(parts.partner ? { partner: parts.partner } : {}), ...(parts.funder ? { funder: parts.funder } : {}), ...(parts.platform ? { platform: true } : {}), ...(mine.length ? { orgs: [org, ...mine] } : {}), ...(login.mustChange ? { mustChange: true } : {}), iat: now, exp: now + 60 };
    // The time of the last sign-in is kept for the Users page. It must never stop a sign-in, so a failure to save it is ignored.
    try { if (config) await d.store.putConfig(org, { ...config, logins: (config.logins ?? []).map((l) => (l.email === login.email ? { ...l, lastSignIn: new Date(d.nowMs()).toISOString() } : l)) }); } catch { /* not kept this time */ }
    const headers = { "set-cookie": sessionCookie(signToken(d.secrets.session, sessionFrom(claims, d.newId(), now)), SESSION_SECONDS), "cache-control": "no-store" };
    return isForm(req) ? { status: 302, headers: { ...headers, location: "/app/" } } : json(200, { ok: true }, headers);
  }
  signInLimit.fail(addr, now0);
  accountLimit.fail(acct, now0);
  return isForm(req) ? back("/app/?signin=wrong-login") : json(401, { error: "That email or password is not right." });
}

// --- A person changes their own password (DECISIONS 338) ---
// Rule: it needs the current password, so a borrowed session cannot take over an account. It is also the one thing a person who was given a temporary password may do. The answer is a fresh session without the "must change" mark.
async function passwordChange(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const c = sessionOf(req, d);
  if (!c) return json(401, { error: "Please sign in first." });
  if (!c.sub.startsWith("login-")) return json(400, { error: "This account signs in from the CRM, so its password is not kept here." });
  const email = c.sub.slice(6);
  const where = c.platform === true ? PLATFORM_ORG : c.org;
  const config = (await d.store.getConfig(where)) ?? defaultConfig();
  const b = (req.body ?? {}) as Record<string, unknown>;
  const r = changeOwnPassword(config.logins ?? [], email, b["current"], b["next"]);
  if ("error" in r) return json(400, { error: r.error });
  await d.store.putConfig(where, { ...config, logins: r.value });
  if (c.platform !== true) await samePasswordIn(d.store, c.orgs, where, email, r.value.find((l) => l.email === email)?.hash ?? ""); // the same new password in their other organisations (DECISIONS 473)
  const now = nowSeconds(d);
  const { mustChange: _m, ...rest } = c;
  const next: Claims = { ...rest, jti: d.newId(), iat: now };
  return json(200, { ok: true }, { "set-cookie": sessionCookie(signToken(d.secrets.session, next), Math.max(1, c.exp - now)), "cache-control": "no-store" });
}

// --- A platform administrator switches organisation (DECISIONS 333) ---
// Rule: only a platform session may do it, only to an organisation that exists, and it keeps the same person and expiry. Every switch is written to that organisation's change log, so its administrators can see a platform administrator was there.
async function switchOrg(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const c = sessionOf(req, d);
  if (!c) return json(401, { error: "Please sign in first." });
  if (c.platform !== true) return switchOwn(req, d, c); // a person with several organisations moves between their own (DECISIONS 473)
  const want = typeof (req.body as { org?: unknown } | undefined)?.org === "string" ? (req.body as { org: string }).org : "";
  if (want !== PLATFORM_ORG && !(await d.store.listOrgs()).includes(want)) return json(400, { error: "That organisation was not found." });
  const now = nowSeconds(d);
  const next: Claims = { ...c, jti: d.newId(), org: want, iat: now };
  if (want !== PLATFORM_ORG) try { await d.store.addChanges(want, [{ at: new Date(d.nowMs()).toISOString(), by: `${c.name} (platform)`, action: "platform-enter", section: "platform", key: "", change: "added", record: { note: "A platform administrator opened this organisation" } }]); } catch (e) { console.error("platform entry not logged", e); }
  return json(200, { ok: true }, { "set-cookie": sessionCookie(signToken(d.secrets.session, next), Math.max(1, c.exp - now)), "cache-control": "no-store" });
}

// --- The platform console (DECISIONS 336) ---
// Rule: only a platform session may use it. It lists the organisations with counts and settings, never any gift, beneficiary or donor; it makes an organisation with its first administrator; and it switches a feature for an organisation. Every change is written to that organisation's change log as "Name (platform)".
const ORG_ID = /^[a-z0-9][a-z0-9-]{1,29}$/;
async function platformApi(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const c = sessionOf(req, d);
  if (!c) return json(401, { error: "Please sign in first." });
  if (c.platform !== true) return json(403, { error: "This is for a platform administrator." });
  const b = (req.body ?? {}) as Record<string, unknown>;
  const at = new Date(d.nowMs()).toISOString();
  // Rule: a platform change is written to the organisation it concerns, and to the platform's own log, so both can be read.
  const log = async (org: string, action: string, note: string): Promise<void> => { for (const where of org === PLATFORM_ORG ? [PLATFORM_ORG] : [org, PLATFORM_ORG]) try { await d.store.addChanges(where, [{ at, by: `${c.name} (platform)`, action, section: "platform", key: org, change: "added", record: { note: where === PLATFORM_ORG && org !== PLATFORM_ORG ? `${org}: ${note}` : note } }]); } catch (e) { console.error("platform change not logged", e); } };
  const summaries = async () => {
    const out = [], linked = await linkedSandboxes(d); // the sandboxes that are super partners of each organisation (DECISIONS 440)
    for (const org of (await d.store.listOrgs()).filter((o) => o !== PLATFORM_ORG)) {
      const cfg = await d.store.getConfig(org);
      const run = await d.store.getRun(org).catch(() => undefined);
      const wos = await d.store.listWorkOrders(org);
      // Rule (DECISIONS 423): the OUTCOMES administrator's dashboard: counts and dates only, never a person or an amount.
      const metrics = orgMetrics({ workOrders: wos, ...(cfg?.assignments ? { assignments: cfg.assignments } : {}), ...(cfg?.progress ? { progress: cfg.progress as never } : {}), projects: cfg?.projects ?? [], ...(cfg?.beneficiaries ? { beneficiaries: cfg.beneficiaries } : {}), ...(cfg?.proposals ? { proposals: cfg.proposals } : {}), logins: cfg?.logins ?? [] });
      out.push({ ...(linked[org] ? { linked: linked[org] } : {}), id: org, name: cfg?.orgName ?? org, kind: cfg?.orgKind ?? "production", relation: relationOf(cfg?.orgRelation), gifts: wos.length, users: (cfg?.logins ?? []).length, partners: (cfg?.projects ?? []).length, features: resolvedFeatures(cfg?.features), lastPickup: run?.lastSuccessAt ?? "", lastRun: cfg?.autoLast?.at ?? "", metrics });
    }
    return out;
  };
  if (b["action"] === "platform-orgs") return json(200, { orgs: await summaries() });
  if (typeof b["action"] === "string" && b["action"].startsWith("platform-link")) return linksApi(b, d, log);
  if (b["action"] === "platform-delete-org") { const r = await deleteOrgApi(b, d, log); return "deleted" in r ? json(200, { ok: true, deleted: r.deleted, orgs: await summaries() }) : r; } // a sandbox, with everything in it (DECISIONS 440)
  if (b["action"] === "platform-world-step") return worldApi(b, d, log); // a test world, one step at a time (DECISIONS 438)
  if (typeof b["action"] === "string" && b["action"].startsWith("platform-privilege")) return privilegesApi(b, d, (note) => log(PLATFORM_ORG, "platform-privileges", note));
  // The platform's own activity, newest first, and the platform administrators (names and emails only, never a password or hash).
  if (b["action"] === "platform-log") return json(200, { log: (await d.store.listChanges(PLATFORM_ORG, 40)).map((e) => ({ at: e.at, by: e.by, action: e.action, org: e.key, note: String((e.record as { note?: unknown })?.note ?? "") })) });
  if (b["action"] === "platform-admins") return json(200, { admins: ((await d.store.getConfig(PLATFORM_ORG))?.logins ?? []).map((l) => ({ email: l.email, name: l.name })) });
  // One organisation's people (names, emails and roles), for the details panel. Nothing about a gift or a beneficiary.
  if (b["action"] === "platform-people") {
    const org = typeof b["org"] === "string" ? b["org"] : "";
    if (org === PLATFORM_ORG || !(await d.store.listOrgs()).includes(org)) return json(400, { error: "That organisation was not found." });
    return json(200, { people: ((await d.store.getConfig(org))?.logins ?? []).map((l) => ({ email: l.email, name: l.name, role: l.role })) });
  }
  if (b["action"] === "platform-update-org") {
    const org = typeof b["org"] === "string" ? b["org"] : "";
    if (org === PLATFORM_ORG || !(await d.store.listOrgs()).includes(org)) return json(400, { error: "That organisation was not found." });
    const cfg = (await d.store.getConfig(org)) ?? defaultConfig();
    const name = typeof b["name"] === "string" ? b["name"].trim().replace(/\s+/g, " ").slice(0, 80) : (cfg.orgName ?? "");
    if (name === "") return json(400, { error: "Give the organisation a name." });
    // Rule (DECISIONS 469): a sandbox never becomes real, real data never becomes a sandbox, and a Stage goes live only by its own deliberate step.
    const was = kindOf(cfg.orgKind), kind = b["kind"] === undefined ? was : kindOf(b["kind"]);
    const refused = kindMove(was, kind, b["makeLive"] === true);
    if (refused !== "") return json(400, { error: refused });
    // Rule (DECISIONS 501): the platform administrator may set Internal or External for any organisation. Not sent: it stays as it is.
    const relation = b["relation"] === undefined ? relationOf(cfg.orgRelation) : relationOf(b["relation"]);
    await d.store.putConfig(org, { ...cfg, orgName: name, orgKind: kind, orgRelation: relation });
    await log(org, "platform-update-org", was === "stage" && kind === "production" ? `${name}: the Stage was made Live, with its setup and records as they are` : `Name ${name}, kind ${kindLabel(kind)}, ${relationLabel(relation)}`);
    return json(200, { ok: true, orgs: await summaries() });
  }
  if (b["action"] === "platform-create-org") {
    const name = typeof b["name"] === "string" ? b["name"].trim().replace(/\s+/g, " ").slice(0, 80) : "";
    if (name === "") return json(400, { error: "Give the organisation a name." });
    // Rule (DECISIONS 448): the short code is made from the name, short and free. One may still be given (a script, a test), and is then checked.
    const taken = [...(await d.store.listOrgs()), PLATFORM_ORG], id = typeof b["id"] === "string" && b["id"].trim() !== "" ? b["id"].trim().toLowerCase() : orgCode(name, taken);
    if (!ORG_ID.test(id)) return json(400, { error: "The short code is 2 to 30 letters, numbers or dashes, starting with a letter or number." });
    if (taken.includes(id)) return json(400, { error: "That short code is already used." });
    const kind = kindOf(b["kind"]);
    const pw = typeof b["adminPassword"] === "string" ? b["adminPassword"] : "", uses = await knownHash(d.store, b["adminEmail"]); // an administrator who already uses OUTCOMES keeps their password (DECISIONS 473)
    if (!uses && pw.length < 12) return json(400, { error: "The first administrator's password needs at least 12 characters." });
    const first = addLogin([], { email: b["adminEmail"], name: b["adminName"], role: "admin", password: pw }, [], [], undefined, uses);
    if ("error" in first) return json(400, { error: first.error });
    await d.store.putConfig(id, { ...defaultConfig(), orgName: name, orgKind: kind, orgRelation: relationOf(b["relation"]), crm: { kind: "upload" }, privileges: adminOnly(), logins: uses ? first.value : first.value.map((l) => ({ ...l, mustChange: true })) }); // the temporary password must be changed at the first sign-in (DECISIONS 338)
    await log(id, "platform-create-org", `Organisation made: ${name} (${kind}, ${relationLabel(relationOf(b["relation"]))})`);
    return json(200, { ok: true, orgs: await summaries() });
  }
  if (b["action"] === "platform-feature") {
    const org = typeof b["org"] === "string" ? b["org"] : "";
    if (org === PLATFORM_ORG || !(await d.store.listOrgs()).includes(org)) return json(400, { error: "That organisation was not found." });
    const cfg = (await d.store.getConfig(org)) ?? defaultConfig();
    const r = setFeature(cfg.features, b["id"], b["on"]);
    if ("error" in r) return json(400, { error: r.error });
    await d.store.putConfig(org, { ...cfg, features: r.value });
    await log(org, "platform-feature", `Feature ${String(b["id"])} switched ${b["on"] === true ? "on" : "off"}`);
    return json(200, { ok: true, orgs: await summaries() });
  }
  return json(400, { error: "That request is not known." });
}

// --- Switch between staff and a partner's view, for testing (DECISIONS 255) ---
// Rule: a platform administrator who looks as a partner and comes back is still a platform administrator (the flag is kept in `staff`; the partner view itself never carries it).
// Rule: only a staff person who may change settings can look at the app as a partner, and only as a partner that exists. The partner view carries the real person in `staff`, so one press brings them back; it keeps the same expiry, so switching never extends a sign-in.
async function viewAs(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const c = sessionOf(req, d);
  if (!c) return json(401, { error: "Please sign in first." });
  const want = typeof (req.body as { partner?: unknown } | undefined)?.partner === "string" ? ((req.body as { partner: string }).partner) : "";
  const wantFunder = typeof (req.body as { funder?: unknown } | undefined)?.funder === "string" ? ((req.body as { funder: string }).funder) : "";
  const now = nowSeconds(d);
  let next: Claims;
  if (wantFunder !== "") {
    // Rule (DECISIONS 418): staff who may change settings can look at the app as a funder that exists, at the administrator level, to test it; one press brings them back.
    if (c.partner !== undefined || c.funder !== undefined || !c.perms.includes(P.settings)) return json(403, { error: "Your account may not switch views." });
    const config = (await d.store.getConfig(c.org)) ?? defaultConfig();
    if (!((config.proposals?.funders ?? []) as { id: string }[]).some((f) => f.id === wantFunder)) return json(400, { error: "That funder was not found." });
    next = { typ: "session", jti: d.newId(), sub: `view-${c.sub}`, name: c.name, org: c.org, perms: funderPermsFor("admin", P.access), funder: wantFunder, staff: { sub: c.sub, name: c.name, perms: c.perms, ...(c.platform ? { platform: true } : {}) }, iat: now, exp: c.exp };
  } else if (want === "") {
    if (!c.staff) return json(400, { error: "You are already on the staff view." });
    next = { typ: "session", jti: d.newId(), sub: c.staff.sub, name: c.staff.name, org: c.org, perms: c.staff.perms, ...(c.staff.platform ? { platform: true } : {}), iat: now, exp: c.exp };
  } else {
    if (c.partner !== undefined || c.funder !== undefined || !c.perms.includes(P.settings)) return json(403, { error: "Your account may not switch views." });
    const config = (await d.store.getConfig(c.org)) ?? defaultConfig();
    if (!(config.projects ?? []).some((p) => p.id === want)) return json(400, { error: "That partner was not found." });
    next = { typ: "session", jti: d.newId(), sub: `view-${c.sub}`, name: c.name, org: c.org, perms: partnerPermsFor("admin"), partner: want, staff: { sub: c.sub, name: c.name, perms: c.perms, ...(c.platform ? { platform: true } : {}) }, iat: now, exp: c.exp };
  }
  return json(200, { ok: true }, { "set-cookie": sessionCookie(signToken(d.secrets.session, next), Math.max(1, c.exp - now)), "cache-control": "no-store" });
}

export async function handleSignIn(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  if (req.method !== "POST") return text(404, "Not found.");
  const b = (req.body ?? {}) as Record<string, unknown>;
  if (b["action"] === "view-as") return viewAs(req, d);
  if (b["action"] === "switch-org") return switchOrg(req, d);
  if (b["action"] === "password-change") return passwordChange(req, d);
  if (b["action"] === "photo-set") return photoSet(req, d); // a person's own profile photo (DECISIONS 535)
  if (typeof b["action"] === "string" && b["action"].startsWith("platform-")) return platformApi(req, d);
  if (b["action"] === "org-privilege-change") return withConflictRetry(orgPrivilegesApi, req, d);
  if (b["action"] === "switch-side") return switchSide(req, d);
  if (typeof b["action"] === "string" && b["action"].startsWith("super-")) return withConflictRetry(superOrgApi, req, d); // super partners (DECISIONS 437)
  if (typeof b["action"] === "string") return withConflictRetry(manage, req, d);
  if (typeof b["email"] === "string") return signInWithAccount(req, d);
  return json(400, { error: "That request is not known." }); // Rule (DECISIONS 334): there is no passphrase sign-in
}

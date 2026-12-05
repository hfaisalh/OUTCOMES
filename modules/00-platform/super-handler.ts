/**
 * super-handler.ts
 *
 * What it does: the server side of super partners (DECISIONS 436, 437). A funding organisation makes a partner a super partner from the partner's profile: it gives the partner its own organisation, or asks one that exists, whose administrator accepts. The super partner then chooses, for each batch, to deliver it itself (an ordinary partner's answer) or to delegate it: the gifts become work orders in its own organisation, with the setup of their items if it has none. Its people move between the partner's view and their organisation with one sign-in. The platform administrator sees every link.
 * Who calls it: signin-handler.ts (`super-*`, `switch-side` and the platform's `platform-link*`), outcomes-handler.ts (what is waiting and the links, on every read), the outcomes action table (`sup-accept`, `sup-refuse`), partner-handler.ts (`cnf-delegate`) and handlers.ts (the other side a person can switch to).
 * Depends on: the store, the pure rules in modules/31-super-partners, the confirmation rules, the agreed rates, the release path of proposals and the sessions.
 * Data flow: the platform's links say which two organisations are joined. A delegation writes to both: work orders in the super partner's organisation first (safe to repeat, each is keyed by the payment it mirrors), then the answer in the funding organisation.
 *
 * Rules:
 * - Rule: an organisation reaches another only through an active link, and only as far as it allows: the super partner reads what was assigned to it and writes its own answer.
 * - Rule (privacy): nothing about a donor crosses. The funding organisation is the supporter of every work order made.
 * - Rule: a person switches side only to an account with their own email that already exists on the other side. Switching never extends a sign-in.
 * - Rule: every link and every handover is written to the change log of both organisations.
 */

import { PERMISSIONS as P } from "../../app/menu.js";
import { rateFor, type Agreement } from "../19-agreements/agreements.js";
import { answerMany, emptyConfirmations, type Confirmations } from "../11-confirmation/confirmation.js";
import { addFunder } from "../29-proposals/funders.js";
import { emptyProposals, type Proposals } from "../29-proposals/types.js";
import { handoverLines, incomingOf, type IncomingBatch, type Upstream } from "../31-super-partners/handover.js";
import { inheritSetup } from "../31-super-partners/inherit.js";
import { acceptLink, addLink, emptyLinks, linkOfPartner, linksInto, linksOutOf, removeLink, requestsFor, setSeePartners, type Links, type SuperLink } from "../31-super-partners/links.js";
import { json, need, nowSeconds, sessionOf, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { sessionCookie, signToken, type Claims } from "./launch-token.js";
import { addLogin, isActive, normEmail, PARTNER_ROLE, PLATFORM_ORG, sessionPartsFor, type Login } from "./logins.js";
import type { OutCtx } from "./outcomes/context.js";
import { saveReleases } from "./outcomes/proposals.js";
import { defaultConfig, type OrgConfig } from "./store.js";
import { adminOnly } from "../30-privileges/role-sets.js";
import { orgCode } from "../20-platform/org-code.js";
import { mayMake, relationLabel, relationOf } from "../20-platform/org-relations.js";
import { cleanSites } from "../01c-crm-connector/site-lock.js";
import { sharedOf } from "./shared-crm.js";
import { makeFunderOrg } from "./super-funder.js";

const platformOf = async (d: Deps): Promise<OrgConfig> => (await d.store.getConfig(PLATFORM_ORG)) ?? defaultConfig();
const linksOf = async (d: Deps): Promise<Links> => (await platformOf(d)).links ?? emptyLinks();
const saveLinks = async (d: Deps, links: Links): Promise<void> => d.store.putConfig(PLATFORM_ORG, { ...(await platformOf(d)), links });
const upstreamOf = (cfg: OrgConfig | null, org: string, workOrders: Upstream["workOrders"]): Upstream => ({ orgName: cfg?.orgName ?? org, assignments: cfg?.assignments?.records ?? [], answers: cfg?.confirmations?.records ?? [], workOrders, ...(cfg?.orgKind === "test" ? { sandbox: true } : {}) });
const nameOf = (cfg: OrgConfig | null, org: string): string => cfg?.orgName ?? org;
const note = async (d: Deps, org: string, by: string, action: string, key: string, words: string): Promise<void> => {
  try { await d.store.addChanges(org, [{ at: new Date(d.nowMs()).toISOString(), by, action, section: "super-partner", key, change: "added", record: { note: words } }]); } catch (e) { console.error("super partner change not logged", e); }
};
// The funding organisation becomes a funder in the super partner's organisation, so prices and proposals can be agreed there.
const withFunder = (down: OrgConfig, name: string, currency: unknown) => addFunder((down.proposals as Proposals | undefined) ?? emptyProposals(), { name, currency: typeof currency === "string" && currency.trim() !== "" ? currency : "GBP" });

// --- The platform administrator: every link, to watch and to remove (DECISIONS 437) ---
export async function linksApi(b: Record<string, unknown>, d: Deps, log: (org: string, action: string, note: string) => Promise<void>): Promise<HttpResponse> {
  const links = await linksOf(d);
  const listing = async (now: Links): Promise<HttpResponse> => {
    const orgs = [];
    for (const id of (await d.store.listOrgs()).filter((o) => o !== PLATFORM_ORG)) { const c = await d.store.getConfig(id); orgs.push({ id, name: nameOf(c, id), partners: (c?.projects ?? []).map((p) => ({ id: p.id, name: p.name })) }); }
    return json(200, { links: now.records, orgs });
  };
  if (b["action"] === "platform-links") return listing(links);
  const link = links.records.find((l) => l.id === b["id"]);
  if (!link) return json(400, { error: "That link was not found." });
  if (b["action"] === "platform-link-remove") {
    const next = removeLink(links, link.id);
    await saveLinks(d, next);
    for (const org of [link.upOrg, link.downOrg]) await log(org, "platform-link", "A super partner link of this organisation was removed. Gifts already handed over stay where they are");
    return listing(next);
  }
  if (b["action"] === "platform-link-see") {
    const r = setSeePartners(links, link.id, b["on"]);
    if ("error" in r) return json(400, { error: r.error });
    await saveLinks(d, r.value);
    await log(link.upOrg, "platform-link", `Seeing the super partner's own partners switched ${b["on"] === true ? "on" : "off"}`);
    return listing(r.value);
  }
  return json(400, { error: "That change is not known." });
}

// --- A funding organisation's administrator: make a partner a super partner; and the other organisation's administrator: answer a request ---
const ORG_ID = /^[a-z0-9][a-z0-9-]{1,29}$/;
export async function superOrgApi(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const a = need(req, d, P.settings);
  if ("response" in a) return a.response;
  const c = a.claims, b = (req.body ?? {}) as Record<string, unknown>, at = new Date(d.nowMs()).toISOString();
  if (c.partner !== undefined || c.funder !== undefined) return json(403, { error: "Your account may not change this." });
  const config = (await d.store.getConfig(c.org)) ?? defaultConfig();
  const links = await linksOf(d), orgs = await d.store.listOrgs();

  // Rule (DECISIONS 503): a funder is given its own organisation, which funds this one as its super partner (super-funder.ts).
  if (b["action"] === "super-make-funder") {
    const m = await makeFunderOrg(c.org, config, b, links, c.name, at, d);
    if ("error" in m) return json(400, { error: m.error });
    await saveLinks(d, m.links);
    await note(d, c.org, c.name, "super-make-funder", m.linkId, m.words);
    await note(d, m.id, `${c.name} (${nameOf(config, c.org)})`, "super-make-funder", m.linkId, `This organisation was made for ${m.funderName}, which funds ${nameOf(config, c.org)} as its super partner`);
    return json(200, { ok: true, message: m.words });
  }

  // The partner's side of the two ways to start (super-make, super-request).
  if (b["action"] === "super-make" || b["action"] === "super-request") {
    const partner = (config.projects ?? []).find((p) => p.id === b["partnerId"]);
    if (!partner) return json(400, { error: "That partner was not found." });
    if (linkOfPartner(links, c.org, partner.id)) return json(400, { error: "That partner is already a super partner, or has been asked." });
    if (b["action"] === "super-request") {
      // Rule: the organisation is named by its short code, which its administrator gives. The list of organisations is never shown.
      const code = typeof b["code"] === "string" ? b["code"].trim().toLowerCase() : "";
      if (!ORG_ID.test(code) || code === PLATFORM_ORG || !orgs.includes(code)) return json(400, { error: "No organisation has that code. Ask the AMAL Platform administrator for the organisation's code." });
      const r = addLink(links, { upOrg: c.org, partnerId: partner.id, downOrg: code, funderId: "" }, c.name, at, true);
      if ("error" in r) return json(400, { error: r.error });
      await saveLinks(d, r.value);
      await note(d, c.org, c.name, "super-request", r.link.id, `${partner.name}: asked its organisation (${code}) to accept being our super partner`);
      await note(d, code, `${c.name} (${nameOf(config, c.org)})`, "super-request", r.link.id, `${nameOf(config, c.org)} asks to fund this organisation as its super partner`);
      return json(200, { ok: true, message: "The request was sent. It is a super partner once its administrator accepts." });
    }
    // Rule (DECISIONS 437): the new organisation is run by the partner's own administrators, with the same sign-in. With none, there is nobody to run it.
    let admins = (config.logins ?? []).filter((l) => l.role === PARTNER_ROLE && l.partnerId === partner.id && isActive(l) && (l.access === undefined || l.access === "admin"));
    // Rule (DECISIONS 445): a partner with no administrator yet is given one in the same step, from the name, email and temporary password typed with the request. That person must choose their own password at the first sign-in.
    let withAdmin: Login[] | null = null;
    if (admins.length === 0) {
      const who = (b["admin"] ?? null) as { name?: unknown; email?: unknown; password?: unknown } | null;
      if (!who || typeof who !== "object") return json(400, { error: "Give the name, email and a temporary password of the person who will run its organisation." });
      const added = addLogin(config.logins ?? [], { email: who.email, name: who.name, role: PARTNER_ROLE, partnerId: partner.id, access: "admin", password: who.password }, [partner.id]);
      if ("error" in added) return json(400, { error: added.error });
      withAdmin = added.value.map((l) => (l.email === normEmail(who.email) ? { ...l, mustChange: true } : l));
      admins = withAdmin.filter((l) => l.email === normEmail(who.email));
    }
    // Rule (DECISIONS 501): Internal or External is chosen here, as the organisation is made. Only an internal organisation makes an internal one.
    const relation = relationOf(b["relation"]), notAllowed = mayMake(config.orgRelation, relation);
    if (notAllowed !== "") return json(400, { error: notAllowed });
    // Rule (DECISIONS 502): an internal organisation made with its CRM sites reads the shared connection from the start, with no key typed. Without sites, or with no shared connection saved, it starts on uploaded files.
    const sites = relation === "internal" ? cleanSites(b["sites"]) : [], onShared = sites.length > 0 && sharedOf(await d.store.getConfig(PLATFORM_ORG)) !== undefined;
    // The new organisation takes the name given, or the partner's own.
    const orgName = typeof b["orgName"] === "string" && b["orgName"].trim() !== "" ? b["orgName"].trim().replace(/\s+/g, " ").slice(0, 100) : partner.name;
    const id = orgCode(orgName, [...orgs, PLATFORM_ORG]); // Rule (DECISIONS 448): a short code from the name, never the whole name
    const logins: Login[] = admins.map((l) => ({ email: l.email, name: l.name, role: "admin", hash: l.hash, ...(l.mustChange ? { mustChange: true } : {}) }));
    // Rule (DECISIONS 439): the new organisation starts with the same features switched on or off as the organisation that funds it, so it has the same pages to work with.
    const fresh: OrgConfig = { ...defaultConfig(), orgName, orgKind: config.orgKind ?? "production", orgRelation: relation, ...(sites.length > 0 ? { orgProfile: { sites: sites.join(", ") } } : {}), crm: onShared ? { kind: "shared" } : { kind: "upload" }, privileges: adminOnly(), logins, ...(config.features ? { features: config.features } : {}) };
    const made = withFunder(fresh, nameOf(config, c.org), b["currency"]);
    if ("error" in made) return json(400, { error: made.error });
    const r = addLink(links, { upOrg: c.org, partnerId: partner.id, downOrg: id, funderId: made.value.id }, c.name, at);
    if ("error" in r) return json(400, { error: r.error });
    if (withAdmin) await d.store.putConfig(c.org, { ...config, logins: withAdmin });
    await d.store.putConfig(id, { ...fresh, proposals: made.value.proposals });
    await saveLinks(d, r.value);
    await note(d, c.org, c.name, "super-make", r.link.id, `${partner.name} is now a super partner, with its own ${relationLabel(relation).toLowerCase()} organisation (${id})${withAdmin ? `, run by ${admins[0]!.name}, added as its administrator` : ""}`);
    await note(d, id, `${c.name} (${nameOf(config, c.org)})`, "super-make", r.link.id, `This organisation was made for ${partner.name}, a super partner of ${nameOf(config, c.org)}`);
    return json(200, { ok: true, message: `${partner.name} now has its own organisation. Its administrator signs in as before and can switch between the two.` });
  }

  // Rule (DECISIONS 446): the organisation that asked can withdraw its request while it is still pending. Once accepted, only the platform administrator removes the link.
  if (b["action"] === "super-withdraw") {
    const mine = linkOfPartner(links, c.org, typeof b["partnerId"] === "string" ? b["partnerId"] : "");
    if (!mine) return json(400, { error: "That request was not found." });
    if (mine.status !== "pending") return json(400, { error: "It has already been accepted, so it cannot be withdrawn here. Ask the AMAL Platform administrator." });
    await saveLinks(d, removeLink(links, mine.id));
    const partnerName = (config.projects ?? []).find((p) => p.id === mine.partnerId)?.name ?? "A partner";
    await note(d, c.org, c.name, "super-withdraw", mine.id, `${partnerName}: the request to its organisation (${mine.downOrg}) was withdrawn`);
    await note(d, mine.downOrg, `${c.name} (${nameOf(config, c.org)})`, "super-withdraw", mine.id, `${nameOf(config, c.org)} withdrew its request to fund this organisation as its super partner`);
    return json(200, { ok: true, message: "The request was withdrawn." });
  }

  // The other organisation's administrator answers a request (super-accept, super-decline).
  const asked = requestsFor(links, c.org).find((l) => l.id === b["id"]);
  if (!asked) return json(400, { error: "That request was not found." });
  const upCfg = await d.store.getConfig(asked.upOrg);
  if (b["action"] === "super-decline") {
    await saveLinks(d, removeLink(links, asked.id));
    await note(d, asked.upOrg, `${c.name} (${nameOf(config, c.org)})`, "super-decline", asked.id, `${nameOf(config, c.org)} declined to be a super partner`);
    return json(200, { ok: true, message: "Declined." });
  }
  if (b["action"] !== "super-accept") return json(400, { error: "That request is not known." });
  const made = withFunder(config, nameOf(upCfg, asked.upOrg), b["currency"]);
  if ("error" in made) return json(400, { error: made.error });
  const r = acceptLink(links, asked.id, made.value.id);
  if ("error" in r) return json(400, { error: r.error });
  await d.store.putConfig(c.org, { ...config, proposals: made.value.proposals });
  await saveLinks(d, r.value);
  for (const org of [asked.upOrg, c.org]) await note(d, org, `${c.name} (${nameOf(config, c.org)})`, "super-accept", asked.id, `${nameOf(config, c.org)} is now a super partner of ${nameOf(upCfg, asked.upOrg)}`);
  return json(200, { ok: true, message: `Accepted. ${nameOf(upCfg, asked.upOrg)} was added as a funder, and gifts it sends for you to delegate will appear at the top of Gifts.` });
}

// --- What a read tells an organisation about its links (names and states only) ---
export interface SuperSummary { funders?: { funderId: string; org: string; name: string }[] /* the funders that run their own organisation (DECISIONS 503) */; internal?: boolean /* this organisation is internal, so it may make an internal one (DECISIONS 501) */; partners: { partnerId: string; org: string; name: string; pending: boolean }[]; requests: { id: string; from: string }[] }
export async function superFor(d: Deps, org: string): Promise<{ incoming: IncomingBatch[]; links: SuperSummary }> {
  const links = await linksOf(d);
  const incoming: IncomingBatch[] = [];
  for (const link of linksInto(links, org)) incoming.push(...incomingOf(link, upstreamOf(await d.store.getConfig(link.upOrg), link.upOrg, await d.store.listWorkOrders(link.upOrg))));
  const partners = [];
  for (const l of links.records.filter((x) => x.upOrg === org)) partners.push({ partnerId: l.partnerId, org: l.downOrg, name: nameOf(await d.store.getConfig(l.downOrg), l.downOrg), pending: l.status === "pending" });
  const requests = [];
  for (const l of requestsFor(links, org)) requests.push({ id: l.id, from: nameOf(await d.store.getConfig(l.upOrg), l.upOrg) });
  const funders = [];
  for (const l of linksInto(links, org)) funders.push({ funderId: l.funderId, org: l.upOrg, name: nameOf(await d.store.getConfig(l.upOrg), l.upOrg) });
  return { incoming, links: { ...(funders.length > 0 ? { funders } : {}), ...(relationOf((await d.store.getConfig(org))?.orgRelation) === "internal" ? { internal: true } : {}), partners, requests } };
}

// --- Delegating: the gifts become work orders in the super partner's organisation, and the answer is marked delegated ---
// Returns the funding organisation's answers with these gifts confirmed and marked, for the caller to save there.
async function delegate(d: Deps, link: SuperLink, up: Upstream, upCfg: OrgConfig, keys: string[], who: string, at: string, today: string): Promise<{ confirmations: Confirmations; made: number; items: number; done: number } | { error: string }> {
  const waiting = incomingOf(link, up).flatMap((x) => x.gifts).filter((g) => g.state === "waiting" && keys.includes(g.key)).map((g) => g.key);
  if (waiting.length === 0) return { error: "None of those gifts is waiting for your answer." };
  const answered = answerMany(upCfg.confirmations ?? emptyConfirmations(), upCfg.assignments?.records ?? [], waiting, "confirmed", who, "", at);
  if ("error" in answered) return answered;
  const down = (await d.store.getConfig(link.downOrg)) ?? defaultConfig();
  const agreements = (upCfg.agreements?.records ?? []) as Agreement[];
  const h = handoverLines(link, up, waiting, (item) => rateFor(agreements, link.partnerId, item, today)?.rate.rate);
  const inherited = inheritSetup(down, upCfg, [...new Set(h.lines.map((l) => l.itemId))]);
  if (inherited.added.length > 0) await d.store.putConfig(link.downOrg, inherited.value);
  const made = await saveReleases(d, link.downOrg, inherited.value, [{ lines: h.lines, extras: h.extras }]);
  const confirmations = { records: answered.value.records.map((r) => (waiting.includes(r.key) && r.partnerId === link.partnerId && r.at === at ? { ...r, delegated: link.id } : r)) };
  await note(d, link.downOrg, who, "delegated", link.id, `Took ${answered.done} gift${answered.done === 1 ? "" : "s"} from ${up.orgName} to delegate: ${made} work order${made === 1 ? "" : "s"} made`);
  return { confirmations, made, items: inherited.added.filter((x) => x.startsWith("item ")).length, done: answered.done };
}
const madeWords = (r: { made: number; items: number }, from: string): string => `${r.made} work order${r.made === 1 ? "" : "s"} added to your organisation's Gifts${r.items ? `, with the setup of ${r.items} item${r.items === 1 ? "" : "s"} copied from ${from}` : ""}.`;

// In the super partner's organisation: take what was sent to delegate it, or say it cannot be taken (sup-accept, sup-refuse).
export async function superAnswer(c: OutCtx): Promise<HttpResponse> {
  const { d, org, b, a, at, config, fail, todayStr } = c;
  const link = linksInto(await linksOf(d), org).find((l) => l.id === b["link"]);
  if (!link) return fail("That link was not found.");
  const keys = Array.isArray(b["keys"]) ? b["keys"].filter((k): k is string => typeof k === "string") : [];
  const upCfg = await d.store.getConfig(link.upOrg);
  if (!upCfg) return fail("The organisation that sent these was not found.");
  const up = upstreamOf(upCfg, link.upOrg, await d.store.listWorkOrders(link.upOrg));
  const who = `${a.claims.name} (${nameOf(config, org)})`;
  let message: string, confirmations: Confirmations, words: string;
  if (b["action"] === "sup-accept") {
    const r = await delegate(d, link, up, upCfg, keys, who, at, todayStr);
    if ("error" in r) return fail(r.error);
    ({ confirmations } = r); message = `Accepted to delegate. ${madeWords(r, up.orgName)}`; words = `took ${r.done} gift${r.done === 1 ? "" : "s"} to delegate through its own organisation`;
  } else {
    const waiting = incomingOf(link, up).flatMap((x) => x.gifts).filter((g) => g.state === "waiting" && keys.includes(g.key)).map((g) => g.key);
    if (waiting.length === 0) return fail("None of those gifts is waiting for your answer.");
    const r = answerMany(upCfg.confirmations ?? emptyConfirmations(), upCfg.assignments?.records ?? [], waiting, "rejected", who, typeof b["reason"] === "string" ? b["reason"] : "", at);
    if ("error" in r) return fail(r.error);
    confirmations = r.value; message = `${up.orgName} was told you cannot take them.`; words = `could not take ${r.done} gift${r.done === 1 ? "" : "s"}`;
  }
  await d.store.putConfig(link.upOrg, { ...upCfg, confirmations });
  await note(d, link.upOrg, who, String(b["action"]), link.id, `Super partner ${nameOf(config, org)} ${words}`);
  return c.reply({ message, ...(await superFor(d, org)) });
}

// On the partner's own screen, in the funding organisation: delegate instead of delivering (cnf-delegate). The caller saves the answers it is given.
export async function partnerDelegate(d: Deps, org: string, config: OrgConfig, partnerId: string, keys: string[], who: string, at: string): Promise<{ confirmations: Confirmations; message: string } | { error: string }> {
  const link = linksOutOf(await linksOf(d), org).find((l) => l.partnerId === partnerId);
  if (!link) return { error: "Delegating is for a super partner with its own organisation." };
  const r = await delegate(d, link, upstreamOf(config, org, await d.store.listWorkOrders(org)), config, keys, who, at, at.slice(0, 10));
  return "error" in r ? r : { confirmations: r.confirmations, message: `Delegated. ${madeWords(r, nameOf(config, org))} Switch to your organisation to assign them to your partners.` };
}
// The organisation a partner delegates to, by name, for its screen. Undefined for an ordinary partner.
export async function superOrgOf(d: Deps, org: string, partnerId: string): Promise<string | undefined> {
  const link = linksOutOf(await linksOf(d), org).find((l) => l.partnerId === partnerId);
  return link ? nameOf(await d.store.getConfig(link.downOrg), link.downOrg) : undefined;
}

// --- One sign-in, two sides (DECISIONS 437): the partner's view in the funding organisation, and the super partner's own organisation ---
// The other side this person can switch to: the account with their own email there, if it exists and is active.
async function otherSide(d: Deps, c: Claims): Promise<{ org: string; login: Login; label: string } | undefined> {
  if (!c.sub.startsWith("login-") || c.funder !== undefined || c.platform === true) return undefined;
  const email = c.sub.slice(6), links = await linksOf(d);
  if (c.partner !== undefined) {
    const link = linksOutOf(links, c.org).find((l) => l.partnerId === c.partner);
    const cfg = link ? await d.store.getConfig(link.downOrg) : null;
    const login = (cfg?.logins ?? []).find((l) => l.email === email && isActive(l) && l.role !== PARTNER_ROLE);
    return link && login ? { org: link.downOrg, login, label: `${nameOf(cfg, link.downOrg)}: your organisation` } : undefined;
  }
  for (const link of linksInto(links, c.org)) {
    const cfg = await d.store.getConfig(link.upOrg);
    const login = (cfg?.logins ?? []).find((l) => l.email === email && isActive(l) && l.role === PARTNER_ROLE && l.partnerId === link.partnerId);
    if (login) return { org: link.upOrg, login, label: `Partner view for ${nameOf(cfg, link.upOrg)}` };
  }
  return undefined;
}
export const otherSideLabel = async (d: Deps, c: Claims): Promise<string | undefined> => (await otherSide(d, c))?.label;
export async function switchSide(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const c = sessionOf(req, d);
  if (!c) return json(401, { error: "Please sign in first." });
  const to = await otherSide(d, c);
  if (!to) return json(400, { error: "There is no other view for your account." });
  const parts = sessionPartsFor(to.login, (await platformOf(d)).privileges, (await d.store.getConfig(to.org))?.privileges);
  const now = nowSeconds(d);
  const next: Claims = { typ: "session", jti: d.newId(), sub: c.sub, name: to.login.name, org: to.org, perms: parts.perms, ...(parts.partner ? { partner: parts.partner } : {}), iat: now, exp: c.exp };
  return json(200, { ok: true }, { "set-cookie": sessionCookie(signToken(d.secrets.session, next), Math.max(1, c.exp - now)), "cache-control": "no-store" });
}

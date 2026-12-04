/**
 * world-handler.ts
 *
 * What it does: makes a test world from the platform console (DECISIONS 438): a funding sandbox filled with the sample data and scenario (gifts, partners, funders and proposals, at every stage up to complete), one of its partners made a super partner with its own sandbox, some of that partner's waiting gifts delegated to it, and that sandbox filled and taken through its own scenario, the delegated gifts included. So the whole journey, across organisations, can be tested without typing anything.
 * Who calls it: the platform console's `platform-world-step` action in signin-handler.ts, one step at a time. Depends on: the same server actions a person would press (the sample setup and scenario, the Super partner switch, delegating), so the world is made exactly as by hand.
 * Data flow: the world's number and the step in; that step is done and a sentence comes back, with the next step to ask for. The browser asks for the steps in turn, so no single request does it all.
 *
 * The chain (DECISIONS 509): three sandboxes. The funding organisation; its super partner, which is the middle organisation that receives the funder's gifts; and a partner of the middle
 * organisation with a sandbox of its own, which delivers. The second level is made with the same steps as the first, run from the middle organisation.
 *
 * Rules:
 * - Rule: only the platform administrator makes a test world, and everything in it is a sandbox: invented data only.
 * - Rule: each step uses the real action a person would use, as "Test world", so the change logs read as a person's would.
 * - Rule: a step that was already done says so and moves on, so a world interrupted half way can be carried on.
 */

import { PERMISSIONS as P } from "../../app/menu.js";
import { FEATURES } from "../20-platform/features.js";
import { emptyLinks, linkOfPartner } from "../31-super-partners/links.js";
import { json, nowSeconds, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { SESSION_COOKIE, signToken, type Claims } from "./launch-token.js";
import { hashPassword, PARTNER_ROLE, PLATFORM_ORG } from "./logins.js";
import { ROLES } from "./roles.js";
import { SAMPLE_LOGIN_DOMAIN } from "./sample-logins.js";
import { handleOutcomes } from "./outcomes-handler.js";
import { partnerDelegate, superOrgApi } from "./super-handler.js";
import { defaultConfig } from "./store.js";

// Rule (DECISIONS 509): a world is a chain of three sandboxes. The first six steps make the funding organisation and its super partner (the middle organisation).
// The last four do the same one level down, from the middle organisation, so a gift can be followed from the funder, through the middle, to the partner that delivers.
export const WORLD_STEPS = ["make", "scenario", "super", "delegate", "fill", "follow", "super2", "delegate2", "fill2", "follow2"] as const;
type Step = (typeof WORLD_STEPS)[number];
const funderOf = (n: number): string => `world${n}`;
const OWN_PARTNER_NAME = "Sample Field Partner"; // the name given, in the super partner's own sandbox, to the sample partner that carries the super partner's name

// A request made as "Test world" inside one sandbox, with every permission, as its administrator would make it.
function asWorld(d: Deps, org: string, body: Record<string, unknown>): HttpRequest {
  const now = nowSeconds(d);
  const claims: Claims = { typ: "session", jti: d.newId(), sub: "test-world", name: "Test world", org, perms: Object.values(P), iat: now, exp: now + 600 };
  return { method: "POST", query: {}, headers: { cookie: `${SESSION_COOKIE}=${signToken(d.secrets.session, claims)}` }, body };
}
const said = (r: HttpResponse): string => { const b = (r.body ?? {}) as { error?: unknown; warning?: unknown; message?: unknown }; return String(b.error ?? b.warning ?? b.message ?? ""); };

export async function worldApi(b: Record<string, unknown>, d: Deps, log: (org: string, action: string, note: string) => Promise<void>): Promise<HttpResponse> {
  const orgs = await d.store.listOrgs();
  // A new world takes the first free number.
  let n = typeof b["world"] === "number" ? b["world"] : 0;
  const asked = (WORLD_STEPS as readonly string[]).includes(String(b["step"])) ? (b["step"] as Step) : "make";
  if (asked === "make") { n = 1; while (orgs.includes(funderOf(n))) n++; }
  const top = funderOf(n);
  if (asked !== "make" && !orgs.includes(top)) return json(400, { error: "That test world was not found." });
  // The second level: the same steps, run from the middle organisation (the first level's super partner) instead of the funding one.
  const second = asked.endsWith("2");
  const step = (second ? asked.slice(0, -1) : asked) as Step;
  const middle = second ? ((await d.store.getConfig(PLATFORM_ORG))?.links ?? emptyLinks()).records.find((l) => l.upOrg === top)?.downOrg : undefined;
  if (second && !middle) return json(400, { error: "The middle organisation was not found. Run the earlier steps first." });
  const funder = middle ?? top;
  const level = second ? "partner of the middle organisation" : "super partner";
  const next = WORLD_STEPS[WORLD_STEPS.indexOf(asked) + 1];
  const done = (words: string): HttpResponse => json(200, { world: n, done: asked, words, ...(next ? { next } : {}) });
  const outcomes = async (org: string, action: string): Promise<HttpResponse> => handleOutcomes(asWorld(d, org, { action }), d);

  if (step === "make") {
    // Rule: a test world is for trying everything, so every feature is switched on in it (a new organisation has some off, the Users page among them).
    await d.store.putConfig(funder, { ...defaultConfig(), orgName: `Test world ${n}: Funding organisation`, orgKind: "test", crm: { kind: "upload" }, features: Object.fromEntries(FEATURES.map((f) => [f.id, true])) });
    await log(funder, "platform-world", `Test world ${n} started: the funding sandbox was made`);
    const r = await outcomes(funder, "sample-load");
    // Rule (DECISIONS 439): one sample person for each staff role, so roles and access can be tried by signing in as them. Like every sample sign-in, none works until an administrator gives it a temporary password.
    const loaded = await d.store.getConfig(funder);
    if (r.status === 200 && loaded) await d.store.putConfig(funder, { ...loaded, logins: [...(loaded.logins ?? []), ...ROLES.filter((role) => role.id !== "none").map((role) => ({ email: `${role.id}.staff${SAMPLE_LOGIN_DOMAIN}`, name: `${role.name} (sample user)`, role: role.id, hash: hashPassword(d.newId() + d.newId()), mustChange: true }))] });
    return r.status === 200 ? done(`Funding sandbox made, with the sample gifts, partners, funders and proposals. ${said(r)}`) : json(400, { error: `The sample data could not be loaded: ${said(r)}` });
  }
  if (step === "scenario") {
    const r = await outcomes(funder, "sample-scenario-load");
    return r.status === 200 ? done(`Its gifts were taken through assignment, answers, allocation and progress. ${said(r)}`) : json(400, { error: `The sample scenario could not be loaded: ${said(r)}` });
  }

  // The super partner: the sample partner with an administrator and the most gifts still waiting for its answer.
  const cfg = (await d.store.getConfig(funder)) ?? defaultConfig();
  const links = (await d.store.getConfig(PLATFORM_ORG))?.links ?? emptyLinks();
  const answered = new Set((cfg.confirmations?.records ?? []).map((c) => `${c.partnerId}|${c.key}`));
  const waitingOf = (partnerId: string): string[] => (cfg.assignments?.records ?? []).filter((a) => a.partnerId === partnerId && !answered.has(`${partnerId}|${a.key}`)).map((a) => a.key);
  const hasAdmin = (partnerId: string): boolean => (cfg.logins ?? []).some((l) => l.role === PARTNER_ROLE && l.partnerId === partnerId && (l.access === undefined || l.access === "admin"));
  const linked = (cfg.projects ?? []).find((p) => linkOfPartner(links, funder, p.id));
  const partner = linked ?? [...(cfg.projects ?? [])].filter((p) => hasAdmin(p.id)).sort((x, y) => waitingOf(y.id).length - waitingOf(x.id).length)[0];
  if (!partner) return json(400, { error: "No partner with an administrator was found in the funding sandbox." });

  if (step === "super") {
    if (linked) return done(`${partner.name} is already a super partner.`);
    const r = await superOrgApi(asWorld(d, funder, { action: "super-make", partnerId: partner.id }), d);
    if (r.status !== 200) return json(400, { error: `The super partner could not be made: ${said(r)}` });
    const own = linkOfPartner((await d.store.getConfig(PLATFORM_ORG))?.links ?? emptyLinks(), funder, partner.id)?.downOrg ?? "";
    // Its own organisation is a sandbox of the same world, and is named so in the list.
    const made = await d.store.getConfig(own);
    if (made) await d.store.putConfig(own, { ...made, orgName: `Test world ${n}: ${partner.name} (${level})`, orgKind: "test" });
    return done(`${partner.name} was made a super partner, with its own sandbox (${own}).`);
  }
  const own = linkOfPartner(links, funder, partner.id)?.downOrg;
  if (!own) return json(400, { error: "The super partner has no organisation yet. Run the earlier step first." });

  if (step === "delegate") {
    // Half of what waits is delegated; the rest is left waiting, so Accept, Refuse and Delegate can be tried by hand.
    const waiting = waitingOf(partner.id), keys = waiting.slice(0, Math.ceil(waiting.length / 2));
    if (keys.length === 0) return done(`${partner.name} has no gift waiting, so nothing was delegated.`);
    const r = await partnerDelegate(d, funder, cfg, partner.id, keys, "Test world", new Date(d.nowMs()).toISOString());
    if ("error" in r) return json(400, { error: `The gifts could not be delegated: ${r.error}` });
    await d.store.putConfig(funder, { ...cfg, confirmations: r.confirmations });
    return done(`${partner.name} had ${waiting.length} gifts waiting: ${keys.length} were delegated to its own sandbox, and ${waiting.length - keys.length} still wait for its answer, to try Accept, Refuse and Delegate by hand.`);
  }
  if (step === "fill") {
    const r = await outcomes(own, "sample-load");
    // Rule (DECISIONS 443): both sandboxes load the same sample set, so the super partner's sandbox would hold a partner with the super partner's own name. It is renamed, with its sample people, so no one reads it as the organisation itself.
    const filled = await d.store.getConfig(own);
    if (r.status === 200 && filled) {
      const renamed = (text: string): string => text.split(partner.name).join(OWN_PARTNER_NAME);
      await d.store.putConfig(own, { ...filled, projects: (filled.projects ?? []).map((p) => (p.name === partner.name ? { ...p, name: OWN_PARTNER_NAME, ...(p.officialName ? { officialName: renamed(p.officialName) } : {}) } : p)), logins: (filled.logins ?? []).map((l) => (l.name.includes(partner.name) && l.email.endsWith(SAMPLE_LOGIN_DOMAIN) ? { ...l, name: renamed(l.name) } : l)) });
    }
    return r.status === 200 ? done(`The super partner's sandbox was given its own partners, projects and beneficiaries. ${said(r)}`) : json(400, { error: `The super partner's sandbox could not be filled: ${said(r)}` });
  }
  const r = await outcomes(own, "sample-scenario-load");
  if (r.status !== 200) return json(400, { error: `The super partner's scenario could not be loaded: ${said(r)}` });
  if (!second) return done(`The delegated gifts were assigned to the super partner's own partners, answered and followed, the first to complete. Next: the same one level down, from the super partner (the middle organisation).`);
  await log(top, "platform-world", `Test world ${n} is ready: ${top} funds, ${funder} is the middle organisation, and ${own} delivers for it`);
  return done(`Test world ${n} is ready, as a chain of three sandboxes: the funding organisation, the middle organisation that receives its gifts, and the middle organisation's own partner. Open each from the list to follow a gift from one to the next.`);
}

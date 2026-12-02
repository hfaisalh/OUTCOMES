/**
 * super-handler.ts
 *
 * What it does: the server side of super partners (DECISIONS 436). For the platform administrator: lists, makes and removes the links between organisations. For a super partner's organisation: says what the organisation that funds it has sent, and accepts or refuses those gifts. Accepting makes the work orders in the super partner's own organisation (with the setup of their items, if it has none) and records the answer in the funding organisation, as a partner's answer.
 * Who calls it: signin-handler.ts (the platform console's `platform-link*` actions), outcomes-handler.ts (what is waiting, on every read) and the outcomes action table (`sup-accept`, `sup-refuse`). Depends on: the store, and the pure rules in modules/31-super-partners, the confirmation rules, the agreed rates and the release path of proposals.
 * Data flow: the platform's links say which two organisations are joined. A read looks into the funding organisation for what it assigned to the super partner. An acceptance writes to both: work orders here first (safe to repeat, since each is keyed by the payment it mirrors), then the answer there.
 *
 * Rules:
 * - Rule: an organisation reaches another only through a link the platform administrator made, and only as the link allows: the super partner reads what was assigned to it and writes its own answer. Nothing else of the funding organisation is read or changed.
 * - Rule (privacy): nothing about a donor crosses. The funding organisation is the supporter of every work order made.
 * - Rule: every handover is written to the change log of both organisations.
 */

import { rateFor, type Agreement } from "../19-agreements/agreements.js";
import { answerMany, emptyConfirmations } from "../11-confirmation/confirmation.js";
import { addFunder } from "../29-proposals/funders.js";
import { emptyProposals, type Proposals } from "../29-proposals/types.js";
import { handoverLines, incomingOf, type IncomingBatch, type Upstream } from "../31-super-partners/handover.js";
import { inheritSetup } from "../31-super-partners/inherit.js";
import { addLink, emptyLinks, linksInto, removeLink, setSeePartners, type Links, type SuperLink } from "../31-super-partners/links.js";
import { json, type Deps, type HttpResponse } from "./http.js";
import { PLATFORM_ORG } from "./logins.js";
import type { OutCtx } from "./outcomes/context.js";
import { saveReleases } from "./outcomes/proposals.js";
import { defaultConfig, type OrgConfig } from "./store.js";

const linksOf = async (d: Deps): Promise<Links> => (await d.store.getConfig(PLATFORM_ORG))?.links ?? emptyLinks();
const upstreamOf = (cfg: OrgConfig | null, org: string, workOrders: Upstream["workOrders"]): Upstream => ({ orgName: cfg?.orgName ?? org, assignments: cfg?.assignments?.records ?? [], answers: cfg?.confirmations?.records ?? [], workOrders });

// --- The platform administrator: the links ---
export async function linksApi(b: Record<string, unknown>, d: Deps, by: string, log: (org: string, action: string, note: string) => Promise<void>): Promise<HttpResponse> {
  const platform = (await d.store.getConfig(PLATFORM_ORG)) ?? defaultConfig();
  const links = platform.links ?? emptyLinks();
  const orgIds = (await d.store.listOrgs()).filter((o) => o !== PLATFORM_ORG);
  const listing = async (now: Links): Promise<HttpResponse> => {
    // Names only: the organisations, and each one's partners to choose the super partner from.
    const orgs = [];
    for (const id of orgIds) { const c = await d.store.getConfig(id); orgs.push({ id, name: c?.orgName ?? id, partners: (c?.projects ?? []).map((p) => ({ id: p.id, name: p.name })) }); }
    return json(200, { links: now.records, orgs });
  };
  if (b["action"] === "platform-links") return listing(links);
  const save = async (next: Links): Promise<void> => d.store.putConfig(PLATFORM_ORG, { ...platform, links: next });

  if (b["action"] === "platform-link-add") {
    const upOrg = String(b["upOrg"] ?? ""), downOrg = String(b["downOrg"] ?? ""), partnerId = String(b["partnerId"] ?? "");
    if (!orgIds.includes(upOrg) || !orgIds.includes(downOrg)) return json(400, { error: "Choose two organisations that exist." });
    const up = await d.store.getConfig(upOrg), down = (await d.store.getConfig(downOrg)) ?? defaultConfig();
    const partner = (up?.projects ?? []).find((p) => p.id === partnerId);
    if (!partner) return json(400, { error: "Choose the partner that runs its own organisation." });
    // Check the link before making anything, then make the funding organisation a funder of the super partner's organisation.
    const dry = addLink(links, { upOrg, partnerId, downOrg, funderId: "to-be-made" }, by, new Date(d.nowMs()).toISOString());
    if ("error" in dry) return json(400, { error: dry.error });
    const made = addFunder((down.proposals as Proposals | undefined) ?? emptyProposals(), { name: up?.orgName ?? upOrg, currency: typeof b["currency"] === "string" && b["currency"].trim() !== "" ? b["currency"] : "GBP" });
    if ("error" in made) return json(400, { error: made.error });
    const r = addLink(links, { upOrg, partnerId, downOrg, funderId: made.value.id }, by, new Date(d.nowMs()).toISOString());
    if ("error" in r) return json(400, { error: r.error });
    await d.store.putConfig(downOrg, { ...down, proposals: made.value.proposals });
    await save(r.value);
    await log(upOrg, "platform-link", `${partner.name} is now a super partner: it runs its own organisation (${down.orgName ?? downOrg})`);
    await log(downOrg, "platform-link", `${up?.orgName ?? upOrg} now funds this organisation as its super partner, and was added as a funder`);
    return listing(r.value);
  }
  const link = links.records.find((l) => l.id === b["id"]);
  if (!link) return json(400, { error: "That link was not found." });
  if (b["action"] === "platform-link-remove") {
    const next = removeLink(links, link.id);
    await save(next);
    await log(link.upOrg, "platform-link", `The super partner link to ${link.downOrg} was removed. Gifts already handed over stay where they are`);
    await log(link.downOrg, "platform-link", `The super partner link from ${link.upOrg} was removed. Gifts already handed over stay where they are`);
    return listing(next);
  }
  if (b["action"] === "platform-link-see") {
    const r = setSeePartners(links, link.id, b["on"]);
    if ("error" in r) return json(400, { error: r.error });
    await save(r.value);
    await log(link.upOrg, "platform-link", `Seeing the super partner's own partners switched ${b["on"] === true ? "on" : "off"}`);
    return listing(r.value);
  }
  return json(400, { error: "That change is not known." });
}

// --- The super partner's organisation: what was sent to it ---
export async function incomingFor(d: Deps, org: string): Promise<IncomingBatch[]> {
  const into = linksInto(await linksOf(d), org);
  const out: IncomingBatch[] = [];
  for (const link of into) out.push(...incomingOf(link, upstreamOf(await d.store.getConfig(link.upOrg), link.upOrg, await d.store.listWorkOrders(link.upOrg))));
  return out;
}

// --- The super partner accepts or refuses gifts (sup-accept, sup-refuse) ---
export async function superAnswer(c: OutCtx): Promise<HttpResponse> {
  const { d, org, b, a, at, config, fail, todayStr } = c;
  const accept = b["action"] === "sup-accept";
  const link: SuperLink | undefined = linksInto(await linksOf(d), org).find((l) => l.id === b["link"]);
  if (!link) return fail("That link was not found.");
  const keys = Array.isArray(b["keys"]) ? b["keys"].filter((k): k is string => typeof k === "string") : [];
  const upCfg = await d.store.getConfig(link.upOrg);
  if (!upCfg) return fail("The organisation that sent these was not found.");
  const up = upstreamOf(upCfg, link.upOrg, await d.store.listWorkOrders(link.upOrg));
  // Rule: only gifts assigned to this super partner and still waiting are answered. One already answered is left as it is.
  const waiting = incomingOf(link, up).flatMap((x) => x.gifts).filter((g) => g.state === "waiting" && keys.includes(g.key));
  if (waiting.length === 0) return fail("None of those gifts is waiting for your answer.");
  const chosen = waiting.map((g) => g.key);
  const who = `${a.claims.name} (${config.orgName ?? org})`;
  const answered = answerMany(upCfg.confirmations ?? emptyConfirmations(), upCfg.assignments?.records ?? [], chosen, accept ? "confirmed" : "rejected", who, typeof b["reason"] === "string" ? b["reason"] : "", at);
  if ("error" in answered) return fail(answered.error);
  let made = 0, added: string[] = [];
  if (accept) {
    // The agreed rate of each item, as the funding organisation recorded it with this partner.
    const agreements = ((upCfg.agreements?.records ?? []) as Agreement[]);
    const h = handoverLines(link, up, chosen, (item) => rateFor(agreements, link.partnerId, item, todayStr)?.rate.rate);
    const inherited = inheritSetup(config, upCfg, [...new Set(h.lines.map((l) => l.itemId))]);
    added = inherited.added;
    // Here first: each work order is keyed by the payment it mirrors, so doing this twice makes nothing twice.
    made = await saveReleases(d, org, inherited.value, [{ lines: h.lines, extras: h.extras }]);
    if (added.length > 0) await c.save(inherited.value);
  }
  // Then the answer, in the funding organisation, as a partner's answer.
  await d.store.putConfig(link.upOrg, { ...upCfg, confirmations: answered.value });
  const words = accept ? `accepted ${answered.done} gift${answered.done === 1 ? "" : "s"}` : `could not take ${answered.done} gift${answered.done === 1 ? "" : "s"}`;
  for (const [where, note] of [[link.upOrg, `Super partner ${config.orgName ?? org} ${words}`], [org, `${words.charAt(0).toUpperCase()}${words.slice(1)} from ${up.orgName}${made ? `: ${made} work order${made === 1 ? "" : "s"} made` : ""}`]] as const)
    try { await d.store.addChanges(where, [{ at, by: who, action: String(b["action"]), section: "super-partner", key: link.id, change: "added", record: { note } }]); } catch (e) { console.error("handover not logged", e); }
  return c.reply({ message: accept ? `Accepted. ${made} work order${made === 1 ? "" : "s"} added to Gifts${added.length ? `, with the setup of ${added.filter((x) => x.startsWith("item ")).length} item${added.filter((x) => x.startsWith("item ")).length === 1 ? "" : "s"} copied from ${up.orgName}` : ""}.` : `${up.orgName} was told you cannot take them.`, incoming: await incomingFor(d, org) });
}

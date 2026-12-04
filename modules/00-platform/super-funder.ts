/**
 * super-funder.ts
 *
 * What it does: gives a funder its own organisation, from the funder's profile (DECISIONS 503). Answers: super-make-funder.
 * It is the other way round from making a partner a super partner: the new organisation is the one that funds, and the organisation
 * that made it is its super partner. A sister office that funds us, or an external funder organisation, starts this way.
 * Who calls it: super-handler.ts, which has checked the session and read the setup and the links.
 * Depends on: the links rule (modules/31-super-partners/links.ts), the Internal and External rule, the site lock, the shared connection,
 * the partner list (modules/06-projects/structure.ts) and the sign-ins (logins.ts). No screen.
 * Data flow: the funder, the new organisation's name, its first administrator and Internal or External in -> a new organisation that
 * holds us as its partner, and a link from it to us that points at the funder we already had. Nothing about a gift or a donor moves.
 *
 * Rules:
 * - Rule: the funder we already hold stays the funder of the link, so its proposals, prices and people are untouched.
 * - Rule: the new organisation starts with one partner, us, so it can assign gifts to us from its first day.
 * - Rule: it needs a first administrator, typed here. A person who already uses OUTCOMES keeps their password (DECISIONS 473); anyone else
 *   gets the temporary one and must choose their own at the first sign-in.
 * - Rule: Internal or External is chosen in the same step (DECISIONS 501), and an internal one given its CRM sites reads the shared
 *   connection from the start (DECISIONS 502).
 * - Rule: a funder has one organisation. A second try is refused.
 */

import { cleanSites } from "../01c-crm-connector/site-lock.js";
import { addProject } from "../06-projects/structure.js";
import { orgCode } from "../20-platform/org-code.js";
import { mayMake, relationLabel, relationOf } from "../20-platform/org-relations.js";
import type { Proposals } from "../29-proposals/types.js";
import { adminOnly } from "../30-privileges/role-sets.js";
import { addLink, type Links } from "../31-super-partners/links.js";
import type { Deps } from "./http.js";
import { addLogin, PLATFORM_ORG } from "./logins.js";
import { knownHash } from "./one-person.js";
import { sharedOf } from "./shared-crm.js";
import { defaultConfig, type OrgConfig } from "./store.js";

export type Made = { error: string } | { id: string; links: Links; linkId: string; funderName: string; orgName: string; words: string };

/** `org` is the organisation asking (the one that will be the super partner), `config` its setup. Saves the new organisation; the caller saves the links and writes the notes. */
export async function makeFunderOrg(org: string, config: OrgConfig, b: Record<string, unknown>, links: Links, by: string, at: string, d: Deps): Promise<Made> {
  const funder = ((config.proposals as Proposals | undefined)?.funders ?? []).find((f) => f.id === b["funderId"]);
  if (!funder) return { error: "That funder was not found." };
  if (links.records.some((l) => l.downOrg === org && l.funderId === funder.id)) return { error: "That funder already has its own organisation." };
  const relation = relationOf(b["relation"]), notAllowed = mayMake(config.orgRelation, relation);
  if (notAllowed !== "") return { error: notAllowed };

  // Its first administrator.
  const who = (b["admin"] ?? null) as { name?: unknown; email?: unknown; password?: unknown } | null;
  if (!who || typeof who !== "object") return { error: "Give the name, email and a temporary password of the person who will run its organisation." };
  const uses = await knownHash(d.store, who.email), pw = typeof who.password === "string" ? who.password : "";
  if (!uses && pw.length < 12) return { error: "The temporary password needs at least 12 characters." };
  const first = addLogin([], { email: who.email, name: who.name, role: "admin", password: pw }, [], [], undefined, uses);
  if ("error" in first) return { error: first.error };

  // The organisation itself, with us as its one partner.
  const orgs = await d.store.listOrgs();
  const orgName = typeof b["orgName"] === "string" && b["orgName"].trim() !== "" ? b["orgName"].trim().replace(/\s+/g, " ").slice(0, 100) : funder.name;
  const id = orgCode(orgName, [...orgs, PLATFORM_ORG]);
  const us = addProject([], config.orgName ?? org);
  const partner = us.value[0];
  if (us.error || !partner) return { error: us.error ?? "Give your own organisation a name first (Organisation, Profile)." };
  const sites = relation === "internal" ? cleanSites(b["sites"]) : [], onShared = sites.length > 0 && sharedOf(await d.store.getConfig(PLATFORM_ORG)) !== undefined;
  const r = addLink(links, { upOrg: id, partnerId: partner.id, downOrg: org, funderId: funder.id }, by, at);
  if ("error" in r) return { error: r.error };
  await d.store.putConfig(id, {
    ...defaultConfig(), orgName, orgKind: config.orgKind ?? "production", orgRelation: relation, crm: onShared ? { kind: "shared" } : { kind: "upload" }, privileges: adminOnly(),
    orgProfile: { currency: funder.currency, ...(sites.length > 0 ? { sites: sites.join(", ") } : {}) }, projects: us.value, ...(config.features ? { features: config.features } : {}),
    logins: uses ? first.value : first.value.map((l) => ({ ...l, mustChange: true })),
  });
  return { id, links: r.value, linkId: r.link.id, funderName: funder.name, orgName, words: `${funder.name} now has its own ${relationLabel(relation).toLowerCase()} organisation (${orgName})${onShared ? ", reading the shared CRM connection" : ""}. It can assign gifts to you as its super partner.` };
}

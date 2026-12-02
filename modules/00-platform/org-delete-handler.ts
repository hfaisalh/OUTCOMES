/**
 * org-delete-handler.ts
 *
 * What it does: deletes a sandbox from the platform console (DECISIONS 440): the organisation with everything it holds, the super partner links it is part of, and, when asked, the sandboxes that are its super partners (so a test world goes in one step). It also says, for the organisations list, which sandboxes hang off each organisation.
 * Who calls it: the platform console's `platform-delete-org` action and its list of organisations, in signin-handler.ts, which has already checked that the session is a platform administrator's. Depends on: the store and the links of modules/31-super-partners.
 * Data flow: the organisation's short code, typed again to confirm, in; the organisation removed from the store and the links, and a sentence in the platform's activity, out.
 *
 * Rules:
 * - Rule: only a sandbox can be deleted here: an organisation marked as holding invented data only. A production organisation is never deleted from the console; that stays a developer's job, after a backup.
 * - Rule: the first organisation (the owner's) and the platform's own place are never deleted, whatever is typed.
 * - Rule: the short code must be typed again exactly, so a slip cannot delete the wrong organisation. It cannot be undone.
 * - Rule: its super partner links go with it. A sandbox made as its super partner goes too only when asked, and only if it is itself a sandbox. Gifts already handed to an organisation that stays are left there.
 */

import { emptyLinks, type Links } from "../31-super-partners/links.js";
import { json, type Deps, type HttpResponse } from "./http.js";
import { PLATFORM_ORG } from "./logins.js";
import { defaultConfig } from "./store.js";

const OWNER_ORG = "mwf";
const linksOf = async (d: Deps): Promise<Links> => (await d.store.getConfig(PLATFORM_ORG))?.links ?? emptyLinks();

// The sandboxes that are super partners of each organisation, by name, for the organisations list.
export async function linkedSandboxes(d: Deps): Promise<Record<string, { id: string; name: string }[]>> {
  const out: Record<string, { id: string; name: string }[]> = {};
  for (const l of (await linksOf(d)).records) {
    const down = await d.store.getConfig(l.downOrg);
    if (down?.orgKind === "test") out[l.upOrg] = [...(out[l.upOrg] ?? []), { id: l.downOrg, name: down.orgName ?? l.downOrg }];
  }
  return out;
}

export async function deleteOrgApi(b: Record<string, unknown>, d: Deps, log: (org: string, action: string, note: string) => Promise<void>): Promise<HttpResponse | { deleted: string[] }> {
  const org = typeof b["org"] === "string" ? b["org"] : "";
  if (org === PLATFORM_ORG || org === OWNER_ORG) return json(400, { error: "That organisation is protected and cannot be deleted." });
  const cfg = await d.store.getConfig(org);
  if (!cfg) return json(400, { error: "That organisation was not found." });
  if (cfg.orgKind !== "test") return json(400, { error: "Only a sandbox can be deleted here. A production organisation is removed by a developer, after a backup." });
  if (b["confirm"] !== org) return json(400, { error: `Type the short code (${org}) to confirm. Deleting cannot be undone.` });
  // The sandboxes that go: this one, and, when asked, the sandboxes that are its super partners.
  const also = b["linked"] === true ? ((await linkedSandboxes(d))[org] ?? []).map((x) => x.id).filter((id) => id !== OWNER_ORG) : [];
  const going = [org, ...also];
  const names: string[] = [];
  for (const id of going) { names.push((await d.store.getConfig(id))?.orgName ?? id); await d.store.deleteOrg(id); }
  // Their links go with them.
  const platform = (await d.store.getConfig(PLATFORM_ORG)) ?? defaultConfig();
  const links = platform.links ?? emptyLinks();
  const kept = links.records.filter((l) => !going.includes(l.upOrg) && !going.includes(l.downOrg));
  if (kept.length !== links.records.length) await d.store.putConfig(PLATFORM_ORG, { ...platform, links: { ...links, records: kept } });
  await log(PLATFORM_ORG, "platform-delete-org", `Deleted ${going.length === 1 ? "the sandbox" : `${going.length} sandboxes`}: ${names.join(", ")}`);
  return { deleted: going };
}

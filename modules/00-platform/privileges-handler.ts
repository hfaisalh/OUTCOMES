/**
 * privileges-handler.ts
 *
 * What it does: the server side of roles and their privileges (DECISIONS 428, 430). For the platform administrator: reads and changes the standard roles of every organisation (the Privileges tab of the platform console). For an organisation's administrator: changes what a role holds in their own organisation, and adds, renames and removes the organisation's own roles (the Roles tab of Users). It also gives the saved layers to whoever needs to read a role.
 * Who calls it: signin-handler.ts (the platform console's actions, the organisation's `org-privilege-change`, and sign-in), handlers.ts (what the Users page is sent), and the partner and funder handlers (the roles their people can be given). Depends on: the store, and the pure rules in modules/30-privileges.
 * Data flow: the request in; the rules decide; the layer is saved in its own place (the platform's, or the organisation's saved setup), a sentence goes to that place's change log, and the saved layer comes back for the screen to draw.
 *
 * Rules:
 * - Rule: the platform's layer applies to every organisation; an organisation's layer applies to it alone and wins there.
 * - Rule: only a person who may change settings in an organisation changes its roles, and never a partner's or funder's own sign-in.
 * - Rule: a role that people hold is not removed: the count is of this organisation for its own role, and of every organisation for a standard one.
 * - Rule (DECISIONS 431): a person's own exception is set by someone who may change settings, on that person's account of this organisation.
 * - Rule: a change reaches a person the next time they sign in, since a session carries the permissions it was given at sign-in.
 */

import { PERMISSIONS as P } from "../../app/menu.js";
import { applyPrivilegeAction } from "../30-privileges/actions.js";
import type { AccountType } from "../30-privileges/catalogue.js";
import { setAreaException, setException } from "../30-privileges/exceptions.js";
import type { SavedPrivileges } from "../30-privileges/role-sets.js";
import { json, need, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { FUNDER_ROLE } from "../29-proposals/funder-access.js";
import { normEmail, PARTNER_ROLE, PLATFORM_ORG, type Login } from "./logins.js";
import { defaultConfig, type OrgConfig } from "./store.js";

// --- The saved layers, lowest first: the platform's, then the organisation's own ---
export type Layers = [SavedPrivileges, SavedPrivileges];
export async function layersOf(d: Deps, config: OrgConfig | undefined | null): Promise<Layers> {
  return [(await d.store.getConfig(PLATFORM_ORG))?.privileges ?? {}, config?.privileges ?? {}];
}

// How many of these accounts hold a role of a type.
const holdersIn = (logins: Login[], type: AccountType, role: string): number =>
  logins.filter((l) => (type === "partner" ? l.role === PARTNER_ROLE && l.access === role : type === "funder" ? l.role === FUNDER_ROLE && l.access === role : l.role === role)).length;

// --- The platform administrator: the standard roles ---
export async function privilegesApi(b: Record<string, unknown>, d: Deps, log: (note: string) => Promise<void>): Promise<HttpResponse> {
  const config = (await d.store.getConfig(PLATFORM_ORG)) ?? defaultConfig();
  if (b["action"] === "platform-privileges") return json(200, { saved: config.privileges ?? {} });
  if (b["action"] !== "platform-privilege-change") return json(400, { error: "That change is not known." });
  // Only removing a role needs to know who holds it, in every organisation.
  const everyone: Login[] = [];
  if (b["op"] === "remove") for (const org of (await d.store.listOrgs()).filter((o) => o !== PLATFORM_ORG)) everyone.push(...((await d.store.getConfig(org))?.logins ?? []));
  const r = applyPrivilegeAction(config.privileges, b, { mark: "p", holders: (type, role) => holdersIn(everyone, type, role) });
  if ("error" in r) return json(400, { error: r.error });
  await d.store.putConfig(PLATFORM_ORG, { ...config, privileges: r.value });
  await log(r.note);
  return json(200, { saved: r.value });
}

// --- An organisation's administrator: its own roles (DECISIONS 430) ---
export async function orgPrivilegesApi(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const a = need(req, d, P.settings);
  if ("response" in a) return a.response;
  const c = a.claims;
  if (c.partner !== undefined || c.funder !== undefined || c.org === PLATFORM_ORG) return json(403, { error: "Your account may not change roles." });
  const config = (await d.store.getConfig(c.org)) ?? defaultConfig();
  const [platform] = await layersOf(d, config);
  const r = applyPrivilegeAction(config.privileges, (req.body ?? {}) as Record<string, unknown>, { below: platform, mark: "o", holders: (type, role) => holdersIn(config.logins ?? [], type, role) });
  if ("error" in r) return json(400, { error: r.error });
  await d.store.putConfig(c.org, { ...config, privileges: r.value });
  try { await d.store.addChanges(c.org, [{ at: new Date(d.nowMs()).toISOString(), by: c.name, action: "privileges", section: "privileges", key: "", change: "added", record: { note: r.note } }]); } catch (e) { console.error("role change not logged", e); }
  return json(200, { saved: r.value });
}

// --- One person's own exception to their role (DECISIONS 431) ---
// The accounts with the exception set or cleared on one of them, and a sentence for the change log; or why not.
export function withException(logins: Login[], b: Record<string, unknown>, layers: Layers): { value: Login[]; note: string } | { error: string } {
  const cur = logins.find((l) => l.email === normEmail(b["email"]));
  if (!cur) return { error: "That account was not found." };
  const type: AccountType = cur.role === PARTNER_ROLE ? "partner" : cur.role === FUNDER_ROLE ? "funder" : "organisation";
  const role = type === "organisation" ? cur.role : cur.access;
  // An area of the work is set as one level; any other privilege as on, off or as the role.
  const r = b["subject"] !== undefined ? setAreaException(type, role, cur, b["subject"], b["level"], ...layers) : setException(type, role, cur, b["privilege"], b["state"], ...layers);
  if ("error" in r) return r;
  const { grant: _g, deny: _d, exAreas: _a, ...rest } = cur;
  return { value: logins.map((l) => (l === cur ? { ...rest, ...r.value } : l)), note: `${cur.name}: ${r.note}` };
}

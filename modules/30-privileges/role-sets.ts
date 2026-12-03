/**
 * role-sets.ts
 *
 * What it does: a role as a set of privileges (DECISIONS 428, 430). It gives the roles of an account type with the privileges each holds now, and the permissions a person signs in with for their type and role. What is saved comes in layers: the platform's (the standard roles of every organisation), then the organisation's own (its changes to those roles, and the roles it added).
 * Who calls it: modules/00-platform/logins.ts (what an account holds when it signs in, and which roles a person can be given), actions.ts here, and the screens (the Privileges tab of the platform console, the Roles tab of Users).
 * Depends on: catalogue.ts and the built-in roles (00-platform/roles.ts, 13-partner-portal/partner-access.ts, 29-proposals/funder-access.ts). Pure.
 * Data flow: the saved layers in, lowest first; the roles and their permissions out. The last layer given is the one being looked at or edited.
 *
 * Rules:
 * - Rule: the Administrator of each type always holds every privilege and cannot be changed, so nobody can be locked out and "look at the app as a partner or funder" always shows everything.
 * - Rule: a higher layer wins. An organisation's set for a role replaces the platform's for that organisation only.
 * - Rule: only a changed role is saved. A role nobody changed follows the layer below it, down to its built-in set.
 * - Rule: a saved set can only hold privileges of its own account type; anything else in it is ignored.
 * - Rule: an unknown or older role is read as each type already reads it: nothing for the organisation, Compliance manager for a funder, and Administrator for a partner account made before partner roles (partner-access.ts).
 * - Rule (DECISIONS 454, 455): only the Administrator of each type is fixed. Every other role, of the organisation, a partner or a funder, belongs to the organisation: a standard one can be renamed, or removed once nobody holds it, in a layer (`renamed`, `hidden`). A new organisation starts with the Administrator only (`adminOnly`).
 * - Rule: an added role that no longer exists gives the least of its type (nothing, Viewer, Compliance manager), never the Administrator.
 */

import { ROLES, roleById } from "../00-platform/roles.js";
import { PARTNER_ACCESS, partnerAccessOf, partnerPermsFor } from "../13-partner-portal/partner-access.js";
import { FUNDER_ACCESS, funderAccessOf, funderPermsFor } from "../29-proposals/funder-access.js";
import { PERMISSIONS as P } from "../../app/menu.js";
import { fromLegacy, fromSeven, isOlderSet, STEPS, withLegacy } from "./areas.js";
import { ALWAYS, privilegesOfType, type AccountType } from "./catalogue.js";
import { isBeforeCosts, withCosts } from "./costs.js";

// --- Types ---
export interface AddedRole { id: string; name: string }
// One layer of what is saved: the roles that were changed (each with the privileges it now holds), and the roles that were added.
export interface SavedPrivileges {
  roles?: Partial<Record<AccountType, Record<string, string[]>>>;
  added?: Partial<Record<AccountType, AddedRole[]>>;
  renamed?: Partial<Record<AccountType, Record<string, string>>>; // a standard role's own name in this layer, by role id (DECISIONS 454)
  hidden?: Partial<Record<AccountType, string[]>>; // the standard roles this layer removed (DECISIONS 454)
  areas?: number; // a mark of when the sets were saved, so an older set keeps what it held: absent means before Donor communications left Setup (DECISIONS 453), 8 before partner costs became a privilege (DECISIONS 457), 9 since
}
type Layer = SavedPrivileges | undefined;

export interface RoleSet {
  id: string;
  name: string;
  privileges: string[]; // what it holds now, in the catalogue's order
  usual: string[]; // what it holds without the layer being edited
  locked: boolean; // the Administrator: always everything
  changed: boolean; // differs from its usual set
  added: boolean; // not a built-in role
  own: boolean; // added in the layer being edited
  editable: boolean; // can be renamed and removed in the layer being edited: one added there, or any standard role other than the Administrator (DECISIONS 454, 455)
}

const ADMIN = "admin";
// An added role's id: "p-" when the platform added it, "o-" when an organisation did.
export const isAddedId = (x: unknown): x is string => typeof x === "string" && /^[op]-[a-z0-9-]{1,48}$/.test(x);

// --- A set saved before a later privilege or area existed ---
// Rule (DECISIONS 453, 457): it keeps what it held: for Donor communications what it held for Setup, and sight of partner costs if it could view Partners and projects.
export const upToDate = (ids: string[], mark: unknown): string[] => { const a = isOlderSet(mark) ? fromSeven(ids) : ids; return isBeforeCosts(mark) ? withCosts(a) : a; };

// --- The built-in roles of each type ---
// Rule (DECISIONS 433): a set written before the areas of the work holds the two broad permissions; each is read as the area privileges it stood for. A higher step brings the lower ones: Delete includes Edit, and Edit includes View.
export function inOrder(type: AccountType, ids: string[]): string[] {
  const all = privilegesOfType(type);
  const wide = new Set(ids.flatMap(fromLegacy));
  for (const p of all) if (p.ladder && wide.has(p.id)) for (const lower of all) if (lower.ladder?.subject === p.ladder.subject && STEPS.indexOf(lower.ladder.step) < STEPS.indexOf(p.ladder.step)) wide.add(lower.id);
  return all.map((p) => p.id).filter((id) => wide.has(id));
}
function builtIn(type: AccountType): { id: string; name: string; usual: string[] }[] {
  if (type === "partner") return PARTNER_ACCESS.map((a) => ({ id: a.id, name: a.name, usual: inOrder(type, partnerPermsFor(a.id)) }));
  if (type === "funder") return FUNDER_ACCESS.map((a) => ({ id: a.id, name: a.name, usual: inOrder(type, funderPermsFor(a.id, P.access)) }));
  return ROLES.filter((r) => r.id !== "none").map((r) => ({ id: r.id, name: r.name, usual: inOrder(type, r.permissions) }));
}

// --- The roles of a type as they stand now ---
export function roleSetsOf(type: AccountType, ...layers: Layer[]): RoleSet[] {
  const L = layers.filter((l): l is SavedPrivileges => l !== undefined && l !== null);
  const all = privilegesOfType(type).map((p) => p.id);
  // The set a role holds, reading the layers from the highest of the first `upto` down to its starting set.
  const held = (id: string, start: string[], upto: number): string[] => {
    for (let i = upto - 1; i >= 0; i--) { const kept = L[i]?.roles?.[type]?.[id]; if (Array.isArray(kept)) return inOrder(type, upToDate(kept, L[i]?.areas)); } // an older set holds for Donor communications what it held for Setup
    return start;
  };
  // Rule (DECISIONS 454): a standard role a layer removed is gone, and one a layer renamed carries the highest layer's name.
  const hidden = new Set(L.flatMap((l) => l.hidden?.[type] ?? []));
  const nameOf = (id: string, name: string): string => { for (let i = L.length - 1; i >= 0; i--) { const n = L[i]?.renamed?.[type]?.[id]; if (typeof n === "string" && n !== "") return n; } return name; };
  const roles = builtIn(type).filter((r) => r.id === ADMIN || !hidden.has(r.id)).map((r) => ({ ...r, name: nameOf(r.id, r.name), added: false, own: false }));
  L.forEach((layer, i) => {
    for (const a of layer.added?.[type] ?? []) if (isAddedId(a?.id) && typeof a.name === "string" && !roles.some((r) => r.id === a.id)) roles.push({ id: a.id, name: a.name, usual: [], added: true, own: i === L.length - 1 });
  });
  return roles.map((r) => {
    const locked = !r.added && r.id === ADMIN;
    const privileges = locked ? all : held(r.id, r.usual, L.length);
    const usual = locked ? all : r.own ? [] : held(r.id, r.usual, L.length - 1);
    return { id: r.id, name: r.name, privileges, usual, locked, changed: !locked && !r.own && privileges.join("|") !== usual.join("|"), added: r.added, own: r.own, editable: r.own || (!r.added && !locked) };
  });
}

// --- A new organisation's roles ---
// Rule (DECISIONS 454): the only role an organisation must have is its Administrator. The other standard roles are MWF's own job titles, so a new organisation starts without them and makes the roles it needs.
export const STANDARD_ROLE_IDS: string[] = ROLES.filter((r) => r.id !== ADMIN && r.id !== "none").map((r) => r.id);
export const adminOnly = (): SavedPrivileges => ({ hidden: { organisation: [...STANDARD_ROLE_IDS] } });
export const standardName = (type: AccountType, id: string): string | undefined => builtIn(type).find((r) => r.id === id)?.name;

// The role an account's saved value means: an added role that exists, else the older and unknown values as each type reads them.
export function roleIdOf(type: AccountType, role: unknown, ...layers: Layer[]): string {
  if (isAddedId(role)) return roleSetsOf(type, ...layers).some((r) => r.id === role) ? role : type === "partner" ? "viewer" : type === "funder" ? "compliance" : "none";
  if (type === "partner") return partnerAccessOf(role);
  if (type === "funder") return funderAccessOf(role);
  return roleById(typeof role === "string" ? role : "").id;
}

// --- What a person signs in with ---
// The type's own permissions, the older broad permissions the areas stand for (so every existing check still works), then the privileges held. An organisation account with no privilege holds nothing at all.
export function sessionPerms(type: AccountType, privileges: string[]): string[] {
  if (type === "organisation" && privileges.length === 0) return [];
  return [...ALWAYS[type].permissions, ...withLegacy(privileges), ...privileges];
}
export function permsFor(type: AccountType, role: unknown, ...layers: Layer[]): string[] {
  const id = roleIdOf(type, role, ...layers);
  return sessionPerms(type, roleSetsOf(type, ...layers).find((r) => r.id === id)?.privileges ?? []);
}

// --- For the lists a role is chosen from ---
// The ids of the added roles of each type, which a person may be given beside the built-in ones.
export type AddedIds = Record<AccountType, string[]>;
export const addedIdsOf = (...layers: Layer[]): AddedIds => ({
  organisation: roleSetsOf("organisation", ...layers).filter((r) => r.added).map((r) => r.id),
  partner: roleSetsOf("partner", ...layers).filter((r) => r.added).map((r) => r.id),
  funder: roleSetsOf("funder", ...layers).filter((r) => r.added).map((r) => r.id),
});
// Each role with one line saying what it holds, in the names of its privileges.
export function roleChoices(type: AccountType, ...layers: Layer[]): { id: string; name: string; what: string }[] {
  const names = new Map(privilegesOfType(type).map((p) => [p.id, p.name]));
  return roleSetsOf(type, ...layers).map((r) => ({ id: r.id, name: r.name, what: r.locked ? "Everything, always." : r.privileges.length === 0 ? (type === "organisation" ? "Nothing yet." : "Sees the work and changes nothing.") : `${r.privileges.map((p) => names.get(p)).join("; ")}.` }));
}

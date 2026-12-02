/**
 * role-sets.ts
 *
 * What it does: a role as a set of privileges (DECISIONS 428). It gives the roles of an account type with the privileges each holds now: the built-in set, or the set the OUTCOMES administrator saved over it. It also gives the permissions a person signs in with for their type and role.
 * Who calls it: modules/00-platform/logins.ts (what an account holds when it signs in), actions.ts here, and the Privileges screen (app/platform/privileges-page.ts). Depends on: catalogue.ts and the built-in roles (00-platform/roles.ts, 13-partner-portal/partner-access.ts, 29-proposals/funder-access.ts). Pure.
 * Data flow: the saved changes (kept once, in the platform's own place) in; the roles and their permissions out.
 *
 * Rules:
 * - Rule: the Administrator of each type always holds every privilege and cannot be changed, so nobody can be locked out and "look at the app as a partner or funder" always shows everything.
 * - Rule: only a changed role is saved. A role nobody changed follows its built-in set, so a privilege added to the built-in set later reaches it.
 * - Rule: a saved set can only hold privileges of its own account type; anything else in it is ignored.
 * - Rule: an unknown or older role is read as each type already reads it: nothing for the organisation, Compliance manager for a funder, and Administrator for a partner account made before partner roles (partner-access.ts).
 */

import { ROLES, roleById } from "../00-platform/roles.js";
import { PARTNER_ACCESS, partnerAccessOf, partnerPermsFor } from "../13-partner-portal/partner-access.js";
import { FUNDER_ACCESS, funderAccessOf, funderPermsFor } from "../29-proposals/funder-access.js";
import { PERMISSIONS as P } from "../../app/menu.js";
import { ALWAYS, privilegesOfType, type AccountType } from "./catalogue.js";

// --- Types ---
// What is saved: for each account type, the roles that were changed, each with the privileges it now holds.
export interface SavedPrivileges { roles?: Partial<Record<AccountType, Record<string, string[]>>> }

export interface RoleSet {
  id: string;
  name: string;
  privileges: string[]; // what it holds now, in the catalogue's order
  usual: string[]; // its built-in set
  locked: boolean; // the Administrator: always everything
  changed: boolean; // differs from its built-in set
}

const ADMIN = "admin";

// --- The built-in roles of each type ---
const inOrder = (type: AccountType, ids: string[]): string[] => privilegesOfType(type).map((p) => p.id).filter((id) => ids.includes(id));
function builtIn(type: AccountType): { id: string; name: string; usual: string[] }[] {
  if (type === "partner") return PARTNER_ACCESS.map((a) => ({ id: a.id, name: a.name, usual: inOrder(type, partnerPermsFor(a.id)) }));
  if (type === "funder") return FUNDER_ACCESS.map((a) => ({ id: a.id, name: a.name, usual: inOrder(type, funderPermsFor(a.id, P.access)) }));
  return ROLES.filter((r) => r.id !== "none").map((r) => ({ id: r.id, name: r.name, usual: inOrder(type, r.permissions) }));
}

// --- The roles of a type as they stand now ---
export function roleSetsOf(type: AccountType, saved?: SavedPrivileges): RoleSet[] {
  const all = privilegesOfType(type).map((p) => p.id);
  return builtIn(type).map((r) => {
    const locked = r.id === ADMIN;
    const kept = saved?.roles?.[type]?.[r.id];
    const privileges = locked ? all : Array.isArray(kept) ? inOrder(type, kept) : r.usual;
    return { id: r.id, name: r.name, privileges, usual: locked ? all : r.usual, locked, changed: !locked && privileges.join("|") !== r.usual.join("|") };
  });
}

// The role id an account's saved value means, the older and unknown values read as each type reads them.
function roleIdOf(type: AccountType, role: unknown): string {
  if (type === "partner") return partnerAccessOf(role);
  if (type === "funder") return funderAccessOf(role);
  return roleById(typeof role === "string" ? role : "").id;
}

// --- What a person signs in with ---
// The type's own permissions, then the privileges of the role. An organisation role with no privilege holds nothing at all.
export function permsFor(type: AccountType, role: unknown, saved?: SavedPrivileges): string[] {
  const set = roleSetsOf(type, saved).find((r) => r.id === roleIdOf(type, role));
  const privileges = set?.privileges ?? [];
  if (type === "organisation" && privileges.length === 0) return [];
  return [...ALWAYS[type].permissions, ...privileges];
}

/**
 * exceptions.ts
 *
 * What it does: one person's own exceptions to their role (DECISIONS 431). A role gives a person its set of privileges; an exception switches one privilege always on or always off for that person alone. It gives what the person holds in the end, where each privilege comes from (the role, or set for this person), and the change that sets or clears an exception.
 * Who calls it: modules/00-platform/logins.ts (what an account signs in with), the server's account actions (privileges-handler.ts) and the Access panel of the Users page (app/users/access-panel.ts). Depends on: catalogue.ts and role-sets.ts. Pure.
 * Data flow: the person's type, role and exceptions and the saved layers in; their permissions, or the rows of the Access panel, or the new exceptions out.
 *
 * Rules:
 * - Rule: an Administrator has no exceptions: it always holds everything, so nobody can be locked out.
 * - Rule: an exception can only be a privilege of the person's own account type. What a type always holds, and never holds, cannot be an exception.
 * - Rule: an exception is kept as the person chose it, even where the role says the same today, so it still holds if the role changes later. It is always shown as "set for this person".
 */

import { fromLegacy } from "./areas.js";
import { privilegesOfType, type AccountType, type Privilege } from "./catalogue.js";
import { inOrder, roleIdOf, roleSetsOf, sessionPerms, type RoleSet, type SavedPrivileges } from "./role-sets.js";

// --- Types ---
export interface Exceptions { grant?: string[]; deny?: string[] } // privileges always on, and always off, for this person
export type ExceptionState = "role" | "on" | "off";
export interface AccessRow { privilege: Privilege; fromRole: boolean; state: ExceptionState; on: boolean }
type Layer = SavedPrivileges | undefined;

const list = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string").flatMap(fromLegacy) : []); // an exception written before the areas is read as the areas it stood for
const roleOf = (type: AccountType, role: unknown, layers: Layer[]): RoleSet | undefined => roleSetsOf(type, ...layers).find((r) => r.id === roleIdOf(type, role, ...layers));

// --- Where each privilege of a person comes from ---
export function accessRows(type: AccountType, role: unknown, ex: Exceptions | undefined, ...layers: Layer[]): { role: RoleSet | undefined; rows: AccessRow[] } {
  const set = roleOf(type, role, layers);
  const grant = set?.locked ? [] : list(ex?.grant), deny = set?.locked ? [] : list(ex?.deny);
  const rows = privilegesOfType(type).map((privilege) => {
    const fromRole = set?.privileges.includes(privilege.id) ?? false;
    const state: ExceptionState = deny.includes(privilege.id) ? "off" : grant.includes(privilege.id) ? "on" : "role";
    return { privilege, fromRole, state, on: state === "role" ? fromRole : state === "on" };
  });
  return { role: set, rows };
}
// How many exceptions a person has that count (of their own type, and not on an Administrator).
export const exceptionCount = (type: AccountType, role: unknown, ex: Exceptions | undefined, ...layers: Layer[]): number => accessRows(type, role, ex, ...layers).rows.filter((r) => r.state !== "role").length;

// --- What the person signs in with ---
export function permsForPerson(type: AccountType, role: unknown, ex: Exceptions | undefined, ...layers: Layer[]): string[] {
  // Rule (DECISIONS 433): Edit includes View, so a person given Edit of an area by exception sees it too.
  return sessionPerms(type, inOrder(type, accessRows(type, role, ex, ...layers).rows.filter((r) => r.on).map((r) => r.privilege.id)));
}

// --- Set or clear one exception ---
export function setException(type: AccountType, role: unknown, ex: Exceptions | undefined, privilege: unknown, state: unknown, ...layers: Layer[]): { value: Exceptions; note: string } | { error: string } {
  const set = roleOf(type, role, layers);
  if (set?.locked) return { error: "An Administrator always holds every privilege, so it has no exceptions." };
  const p = privilegesOfType(type).find((x) => x.id === privilege);
  if (!p) return { error: "That privilege does not belong to this type of account." };
  if (state !== "role" && state !== "on" && state !== "off") return { error: "Choose: as the role, always on, or always off." };
  const grant = list(ex?.grant).filter((id) => id !== p.id), deny = list(ex?.deny).filter((id) => id !== p.id);
  if (state === "on") grant.push(p.id);
  if (state === "off") deny.push(p.id);
  return { value: { ...(grant.length ? { grant } : {}), ...(deny.length ? { deny } : {}) }, note: `"${p.name}" ${state === "role" ? "follows the role again" : state === "on" ? "always on for this person" : "always off for this person"}` };
}

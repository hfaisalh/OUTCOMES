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

import { AREAS_NOW, fromLegacy, fromSeven, isOlderSet, LEVEL_WORDS, STEPS, type AreaLevel, type AreaStep } from "./areas.js";
import { privilegesOfType, type AccountType, type Privilege } from "./catalogue.js";
import { inOrder, roleIdOf, roleSetsOf, sessionPerms, type RoleSet, type SavedPrivileges } from "./role-sets.js";

// --- Types ---
export interface Exceptions { grant?: string[]; deny?: string[]; exAreas?: number } // privileges always on, and always off, for this person; exAreas: how many areas there were when they were saved (DECISIONS 453)
export type ExceptionState = "role" | "on" | "off";
export interface AccessRow { privilege: Privilege; fromRole: boolean; state: ExceptionState; on: boolean }
type Layer = SavedPrivileges | undefined;

const list = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string").flatMap(fromLegacy) : []); // an exception written before the areas is read as the areas it stood for
// Rule (DECISIONS 453): exceptions saved while there were seven areas say for Donor communications what they said for Setup.
const listsOf = (ex: Exceptions | undefined): { grant: string[]; deny: string[] } => { const up = (x: unknown): string[] => (isOlderSet(ex?.exAreas) ? fromSeven(list(x)) : list(x)); return { grant: up(ex?.grant), deny: up(ex?.deny) }; };
const kept = (grant: string[], deny: string[]): Exceptions => ({ ...(grant.length ? { grant } : {}), ...(deny.length ? { deny } : {}), ...(grant.length || deny.length ? { exAreas: AREAS_NOW } : {}) });
const roleOf = (type: AccountType, role: unknown, layers: Layer[]): RoleSet | undefined => roleSetsOf(type, ...layers).find((r) => r.id === roleIdOf(type, role, ...layers));

// --- Where each privilege of a person comes from ---
export function accessRows(type: AccountType, role: unknown, ex: Exceptions | undefined, ...layers: Layer[]): { role: RoleSet | undefined; rows: AccessRow[] } {
  const set = roleOf(type, role, layers);
  const mine = listsOf(ex);
  const grant = set?.locked ? [] : mine.grant, deny = set?.locked ? [] : mine.deny;
  const rows = privilegesOfType(type).map((privilege) => {
    const fromRole = set?.privileges.includes(privilege.id) ?? false;
    const state: ExceptionState = deny.includes(privilege.id) ? "off" : grant.includes(privilege.id) ? "on" : "role";
    return { privilege, fromRole, state, on: state === "role" ? fromRole : state === "on" };
  });
  return { role: set, rows };
}
// How many exceptions a person has that count (of their own type, and not on an Administrator).
// An area of the work set for the person counts once, whatever its level.
export function exceptionCount(type: AccountType, role: unknown, ex: Exceptions | undefined, ...layers: Layer[]): number {
  const { rows } = accessRows(type, role, ex, ...layers);
  return rows.filter((r) => !r.privilege.ladder && r.state !== "role").length + areaAccess(rows).filter((a) => a.set).length;
}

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
  const grant = listsOf(ex).grant.filter((id) => id !== p.id), deny = listsOf(ex).deny.filter((id) => id !== p.id);
  if (state === "on") grant.push(p.id);
  if (state === "off") deny.push(p.id);
  return { value: kept(grant, deny), note: `"${p.name}" ${state === "role" ? "follows the role again" : state === "on" ? "always on for this person" : "always off for this person"}` };
}

// --- One area of the work for one person: a level, not three separate lines (DECISIONS 435) ---
export interface AreaAccess { subject: string; name: string; fromRole: AreaLevel; set: boolean; level: AreaLevel } // set: the person has their own level; level: what they hold in the end
const levelFrom = (rows: AccessRow[], on: (r: AccessRow) => boolean): AreaLevel => [...STEPS].reverse().find((st) => rows.some((r) => r.privilege.ladder?.step === st && on(r))) ?? "none";
export function areaAccess(rows: AccessRow[]): AreaAccess[] {
  const subjects = [...new Set(rows.filter((r) => r.privilege.ladder).map((r) => r.privilege.ladder!.subject))];
  return subjects.map((subject) => {
    const mine = rows.filter((r) => r.privilege.ladder?.subject === subject);
    return { subject, name: mine[0]!.privilege.ladder!.name, fromRole: levelFrom(mine, (r) => r.fromRole), set: mine.some((r) => r.state !== "role"), level: levelFrom(mine, (r) => r.on) };
  });
}
// Sets one person's own level for an area, or puts them back on their role ("role"). Every step up to the level is always on for them, and every step above it always off.
export function setAreaException(type: AccountType, role: unknown, ex: Exceptions | undefined, subject: unknown, level: unknown, ...layers: Layer[]): { value: Exceptions; note: string } | { error: string } {
  if (roleOf(type, role, layers)?.locked) return { error: "An Administrator always holds every privilege, so it has no exceptions." };
  const steps = privilegesOfType(type).filter((p) => p.ladder?.subject === subject);
  if (steps.length === 0) return { error: "That area was not found." };
  if (level !== "role" && level !== "none" && !STEPS.includes(level as AreaStep)) return { error: "Choose: as the role, None, View, Edit or Delete." };
  const ids = steps.map((p) => p.id), upTo = STEPS.indexOf(level as AreaStep);
  const grant = listsOf(ex).grant.filter((id) => !ids.includes(id)), deny = listsOf(ex).deny.filter((id) => !ids.includes(id));
  if (level !== "role") for (const p of steps) (STEPS.indexOf(p.ladder!.step) <= upTo ? grant : deny).push(p.id);
  return { value: kept(grant, deny), note: `${steps[0]!.ladder!.name} ${level === "role" ? "follows the role again" : `set to ${LEVEL_WORDS[level as AreaLevel]} for this person`}` };
}


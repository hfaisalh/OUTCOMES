/**
 * logins.ts
 *
 * What it does: the test sign-in accounts (DECISIONS 250). Each account is an email, a name, a password (kept only as a salted hash) and what it signs in as: an example staff role, or one partner. Used for testing the staff and partner journeys before the CRM sends real sign-ins.
 * Who calls it: the sign-in handler (signin-handler.ts) and the tests. Depends on: roles.ts, the partner permissions (13-partner-portal/scope.ts) and Node's crypto (scrypt).
 * Rules:
 * - Rule: the real product signs people in from the CRM (DECISIONS 24). These accounts exist for testing and are kept in the organisation's own setup, never shared between organisations.
 * - Rule: a password is never kept or sent back, only its hash. A wrong email and a wrong password give the same answer, so nobody can learn which emails exist.
 * - Rule: what an account may do is decided only by what it signs in as. A partner account carries the partner's id and the two partner permissions and nothing else (DECISIONS 249).
 */

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { PERMISSIONS as P } from "../../app/menu.js";
import { ROLES } from "./roles.js";
import { FUNDER_ROLE, funderAccessOf, isFunderAccess } from "../29-proposals/funder-access.js";
import { isPartnerAccess, partnerAccessOf } from "../13-partner-portal/partner-access.js";
import { isAddedId, type AddedIds, type SavedPrivileges } from "../30-privileges/role-sets.js";
import { permsForPerson } from "../30-privileges/exceptions.js";

// --- Types ---
export interface Login {
  email: string; // lower case
  name: string;
  role: string; // an example staff role id, or "partner"
  partnerId?: string; // set when role is "partner"
  funderId?: string; // set when role is "funder" (DECISIONS 417)
  access?: string; // the role of a partner account (admin, field, viewer) or a funder account (admin, programmes, manager, compliance), DECISIONS 421. Absent on a partner account: administrator
  grant?: string[]; // privileges always on for this person, beside their role (DECISIONS 431)
  deny?: string[]; // privileges always off for this person, whatever their role
  exAreas?: number; // how many areas of the work there were when the exceptions were saved (DECISIONS 453)
  hash: string; // "scrypt$<salt>$<hash>", hex
  active?: boolean; // false: the account is switched off and cannot sign in. Absent: active (DECISIONS 338)
  lastSignIn?: string; // ISO time of the last sign-in
  photo?: string; // the person's own profile photo, a small square picture as a data URL (DECISIONS 535)
  mustChange?: boolean; // the password was set by someone else, so the person must choose their own before anything else
}
export type PublicLogin = Omit<Login, "hash">;
export const PARTNER_ROLE = "partner";
export const PLATFORM_ROLE = "platform"; // a platform administrator (DECISIONS 333): made only by the command line, never by an organisation
export const PLATFORM_ORG = "_platform"; // the reserved place the platform administrators are kept, apart from every organisation
export const MIN_PASSWORD_NEW = 12; // Rule (DECISIONS 338): a password set from now on needs 12 characters

// --- Password ---
const KEY_BYTES = 32;
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${scryptSync(password, salt, KEY_BYTES).toString("hex")}`;
}
export function checkPassword(password: string, stored: string): boolean {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const given = scryptSync(password, Buffer.from(salt, "hex"), KEY_BYTES);
  const good = Buffer.from(hash, "hex");
  return given.length === good.length && timingSafeEqual(given, good);
}

// --- The rules ---
export const normEmail = (s: unknown): string => (typeof s === "string" ? s.trim().toLowerCase() : "");
export const validEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 120;
export const isActive = (l: Login): boolean => l.active !== false;
// Rule (DECISIONS 430): an added role is shown as it is kept; an older or unknown value is read as its type reads it.
const accessShown = (l: Login, read: (x: unknown) => string): string => (isAddedId(l.access) ? l.access : read(l.access));
export const publicOf = (l: Login): PublicLogin => ({ email: l.email, name: l.name, role: l.role, ...(l.partnerId ? { partnerId: l.partnerId } : {}), ...(l.funderId ? { funderId: l.funderId, access: accessShown(l, funderAccessOf) } : {}), ...(l.role === PARTNER_ROLE ? { access: accessShown(l, partnerAccessOf) } : {}), ...(l.grant?.length ? { grant: l.grant } : {}), ...(l.deny?.length ? { deny: l.deny } : {}), ...(l.exAreas ? { exAreas: l.exAreas } : {}), active: isActive(l), ...(l.lastSignIn ? { lastSignIn: l.lastSignIn } : {}), ...(l.mustChange ? { mustChange: true } : {}), ...(l.photo ? { photo: l.photo } : {}) });

type Result = { value: Login[] } | { error: string };

// The roles a person can be given beside the built-in ones: the roles added by the platform or by this organisation (DECISIONS 430).
const NO_ADDED: AddedIds = { organisation: [], partner: [], funder: [] };
const has = (list: string[], x: unknown): x is string => typeof x === "string" && list.includes(x);

// Adds an account. `partnerIds` are the partners that exist, so an account cannot point at one that does not.
export function addLogin(existing: Login[], raw: { email: unknown; name: unknown; role: unknown; partnerId?: unknown; funderId?: unknown; access?: unknown; password: unknown }, partnerIds: string[], funderIds: string[] = [], added: AddedIds = NO_ADDED, known?: string): Result {
  // Rule (DECISIONS 473): `known` is the locked password of a person who already uses OUTCOMES. They keep it, and no password is asked for.
  const email = normEmail(raw.email);
  const name = typeof raw.name === "string" ? raw.name.trim().replace(/\s+/g, " ").slice(0, 80) : "";
  const role = typeof raw.role === "string" ? raw.role : "";
  const partnerId = typeof raw.partnerId === "string" ? raw.partnerId : "";
  const password = typeof raw.password === "string" ? raw.password : "";
  if (!validEmail(email)) return { error: "Enter a valid email address." };
  if (name === "") return { error: "Enter a name." };
  if (existing.some((l) => l.email === email)) return { error: "That email already has an account." };
  if (!known && password.length < MIN_PASSWORD_NEW) return { error: `The password needs at least ${MIN_PASSWORD_NEW} characters.` };
  const funder = funderPartOf(role, raw.funderId, raw.access, funderIds, added.funder);
  if ("error" in funder) return funder;
  if (role === PARTNER_ROLE) {
    if (!partnerIds.includes(partnerId)) return { error: "Choose the partner this account belongs to." };
  } else if (role !== FUNDER_ROLE && !ROLES.some((r) => r.id === role) && !has(added.organisation, role)) return { error: "Choose what this account signs in as." };
  return { value: [...existing, { email, name, role, ...(role === PARTNER_ROLE ? { partnerId, access: isPartnerAccess(raw.access) || has(added.partner, raw.access) ? raw.access : "admin" } : {}), ...funder.value, hash: known ?? hashPassword(password) }] };
}

// Rule (DECISIONS 417): a funder account belongs to a funder that exists, at one access level. Any other account has neither.
function funderPartOf(role: string, funderId: unknown, access: unknown, funderIds: string[], addedRoles: string[] = []): { value: { funderId?: string; access?: string } } | { error: string } {
  if (role !== FUNDER_ROLE) return { value: {} };
  const id = typeof funderId === "string" ? funderId : "";
  if (!funderIds.includes(id)) return { error: "Choose the funder this account belongs to." };
  return { value: { funderId: id, access: has(addedRoles, access) ? access : isFunderAccess(access) ? funderAccessOf(access) : "compliance" } };
}

export const removeLogin = (existing: Login[], email: unknown): Login[] => existing.filter((l) => l.email !== normEmail(email));

// The account for an email and password, or undefined. Always does one password check, so a missing email takes as long as a wrong password.
const DUMMY = hashPassword("not-a-real-password");
export function findLogin(existing: Login[], email: unknown, password: unknown): Login | undefined {
  const l = existing.find((x) => x.email === normEmail(email));
  const ok = checkPassword(typeof password === "string" ? password : "", l ? l.hash : DUMMY);
  return l && ok && isActive(l) ? l : undefined; // Rule (DECISIONS 338): a switched-off account answers exactly like a wrong password
}

// What the account holds when signed in. Partner: only the partner's own permissions and its id. Staff: the role's permissions.
// Rule (DECISIONS 428): a role is a set of privileges that may have been changed; `saved` is those changes, the platform's first and then the organisation's own (DECISIONS 430), read at sign-in. The person's own exceptions are then applied on top (DECISIONS 431).
export function sessionPartsFor(l: Login, ...saved: (SavedPrivileges | undefined)[]): { perms: string[]; partner?: string; funder?: string; platform?: true } {
  // Rule (DECISIONS 333): a platform administrator holds every permission and may switch organisation; it is checked by the account being in the reserved platform place, not by what the role says.
  if (l.role === PLATFORM_ROLE) return { perms: Object.values(P), platform: true };
  // Rule (DECISIONS 417): a funder account holds only the funder permissions of its level, and its funder's id.
  if (l.role === FUNDER_ROLE && l.funderId) return { perms: permsForPerson("funder", l.access, l, ...saved), funder: l.funderId };
  // Rule (DECISIONS 421): a partner account holds the partner's own permissions plus what its role adds.
  return l.role === PARTNER_ROLE && l.partnerId ? { perms: permsForPerson("partner", l.access, l, ...saved), partner: l.partnerId } : { perms: permsForPerson("organisation", l.role, l, ...saved) };
}

// --- Managing the accounts of an organisation (DECISIONS 338) ---
// Rule: an organisation must always keep one active administrator, so nobody can lock the organisation out of its own settings. The check runs after every change that could remove one.
const keepsAdmin = (list: Login[]): boolean => list.some((l) => l.role === "admin" && isActive(l));
const guard = (before: Login[], after: Login[]): Result => (keepsAdmin(after) || !keepsAdmin(before) ? { value: after } : { error: "An organisation needs at least one active administrator." });
const find = (existing: Login[], email: unknown): Login | undefined => existing.find((l) => l.email === normEmail(email));

// Changes a person's name, role or partner. A partner account needs its partner; a staff role has none.
export function updateLogin(existing: Login[], email: unknown, patch: { name?: unknown; role?: unknown; partnerId?: unknown; funderId?: unknown; access?: unknown }, partnerIds: string[], funderIds: string[] = [], added: AddedIds = NO_ADDED): Result {
  const cur = find(existing, email);
  if (!cur) return { error: "That account was not found." };
  const name = patch.name === undefined ? cur.name : typeof patch.name === "string" ? patch.name.trim().replace(/\s+/g, " ").slice(0, 80) : "";
  const role = patch.role === undefined ? cur.role : typeof patch.role === "string" ? patch.role : "";
  if (name === "") return { error: "Enter a name." };
  const partnerId = role === PARTNER_ROLE ? (typeof patch.partnerId === "string" ? patch.partnerId : cur.partnerId ?? "") : "";
  const funder = funderPartOf(role, patch.funderId ?? cur.funderId, patch.access ?? cur.access, funderIds, added.funder);
  if ("error" in funder) return funder;
  if (role === PARTNER_ROLE) { if (!partnerIds.includes(partnerId)) return { error: "Choose the partner this account belongs to." }; }
  else if (role !== FUNDER_ROLE && !ROLES.some((r) => r.id === role) && !has(added.organisation, role)) return { error: "Choose what this account signs in as." };
  const { partnerId: _gone, funderId: _f, access: _a, ...rest } = cur;
  const partnerAccess = isPartnerAccess(patch.access) || has(added.partner, patch.access) ? patch.access : cur.role === PARTNER_ROLE && isAddedId(cur.access) ? cur.access : partnerAccessOf(cur.role === PARTNER_ROLE ? cur.access : undefined);
  return guard(existing, existing.map((l) => (l === cur ? { ...rest, name, role, ...(role === PARTNER_ROLE ? { partnerId, access: partnerAccess } : {}), ...funder.value } : l)));
}

// Switches an account off or on. A switched-off account keeps its record, so switching it on again brings everything back.
export function setActive(existing: Login[], email: unknown, active: unknown): Result {
  const cur = find(existing, email);
  if (!cur) return { error: "That account was not found." };
  if (typeof active !== "boolean") return { error: "An account is on or off." };
  return guard(existing, existing.map((l) => (l === cur ? { ...l, active } : l)));
}

// Sets a temporary password. The person must choose their own at the next sign-in.
export function resetPassword(existing: Login[], email: unknown, password: unknown): Result {
  const cur = find(existing, email);
  if (!cur) return { error: "That account was not found." };
  if (typeof password !== "string" || password.length < MIN_PASSWORD_NEW) return { error: `The temporary password needs at least ${MIN_PASSWORD_NEW} characters.` };
  return { value: existing.map((l) => (l === cur ? { ...l, hash: hashPassword(password), mustChange: true } : l)) };
}

// A person changes their own password: they must give the current one, and the new one must be different and long enough.
export function changeOwnPassword(existing: Login[], email: unknown, current: unknown, next: unknown): Result {
  const cur = find(existing, email);
  if (!cur || typeof current !== "string" || !checkPassword(current, cur.hash)) return { error: "The current password is not right." };
  if (typeof next !== "string" || next.length < MIN_PASSWORD_NEW) return { error: `The new password needs at least ${MIN_PASSWORD_NEW} characters.` };
  if (next === current) return { error: "Choose a password that is different from the current one." };
  const { mustChange: _m, ...rest } = cur;
  return { value: existing.map((l) => (l === cur ? { ...rest, hash: hashPassword(next) } : l)) };
}

// Removing an account also keeps one active administrator.
export const removeLoginSafely = (existing: Login[], email: unknown): Result => guard(existing, removeLogin(existing, email));

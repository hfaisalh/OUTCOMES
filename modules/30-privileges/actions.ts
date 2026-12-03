/**
 * actions.ts
 *
 * What it does: the changes that can be made to roles (DECISIONS 428, 430, 433): switch one privilege on or off for a role, set the level of one area of the work (None, View, Edit, Delete), put a role back to its usual set, add a role (empty, or starting from another role's privileges), rename and remove a role that was added. Each answer carries a plain sentence for the change log.
 * Who calls it: the server (modules/00-platform/privileges-handler.ts), for the platform administrator's layer and for an organisation administrator's own layer, and the tests. Depends on: catalogue.ts and role-sets.ts. Pure: the layer being edited, the request and what surrounds it in; the new layer and the sentence, or a refusal, out.
 *
 * Rules:
 * - Rule: the Administrator of each type cannot be changed (role-sets.ts).
 * - Rule: a role can only be given a privilege of its own account type.
 * - Rule: a role put back to exactly its usual set is no longer kept as changed.
 * - Rule (DECISIONS 454, 455): a role added in this layer can be renamed or removed here, and so can any standard role other than the Administrator, of the organisation, a partner or a funder. A role added in the layer below can only have what it holds changed.
 * - Rule (DECISIONS 454): a new role starts empty, from one of the starting points (starters.ts), or as a copy of a role that exists.
 * - Rule: a role that people hold cannot be removed. They are given another role first, so nobody is left with less than was meant.
 * - Rule: a role's name is used once in its account type, so two roles are never confused.
 */

import { LEVEL_WORDS, STEPS, type AreaLevel, type AreaStep } from "./areas.js";
import { SETS_WITH_COSTS } from "./costs.js";
import { ACCOUNT_TYPES, isAccountType, privilegesOfType, type AccountType } from "./catalogue.js";
import { roleSetsOf, standardName, upToDate, type AddedRole, type SavedPrivileges } from "./role-sets.js";
import { starterById } from "./starters.js";

export type PrivilegeResult = { value: SavedPrivileges; note: string } | { error: string };
// What surrounds the layer being edited: the layer below it (the platform's, when an organisation edits), the mark of who adds ("p" platform, "o" organisation), and how many people hold a role.
export interface Around { below?: SavedPrivileges | undefined; mark?: "p" | "o"; holders?: (type: AccountType, role: string) => number }

export const MAX_ADDED = 30; // added roles of one account type in one layer
const MAX_NAME = 40;
const typeName = (type: AccountType): string => ACCOUNT_TYPES.find((t) => t.id === type)?.name ?? type;
const cleanName = (x: unknown): string => (typeof x === "string" ? x.trim().replace(/\s+/g, " ").slice(0, MAX_NAME) : "");

// --- Keeping the layer tidy: nothing empty is left in it ---
function tidy(roles: SavedPrivileges["roles"], added: SavedPrivileges["added"], rest: Pick<SavedPrivileges, "renamed" | "hidden"> = {}): SavedPrivileges {
  const out: SavedPrivileges = {};
  const filled = <T,>(x: Partial<Record<AccountType, T>> | undefined, has: (v: T) => boolean): Partial<Record<AccountType, T>> => Object.fromEntries(Object.entries(x ?? {}).filter(([, v]) => v !== undefined && has(v as T))) as Partial<Record<AccountType, T>>;
  const r = filled(roles, (v) => Object.keys(v).length > 0), a = filled(added, (v) => v.length > 0);
  const n = filled(rest.renamed, (v) => Object.keys(v).length > 0), h = filled(rest.hidden, (v) => v.length > 0);
  if (Object.keys(r).length > 0) { out.roles = r; out.areas = SETS_WITH_COSTS; } // saved sets carry the mark of when they were written (DECISIONS 453, 457)
  if (Object.keys(a).length > 0) out.added = a;
  if (Object.keys(n).length > 0) out.renamed = n;
  if (Object.keys(h).length > 0) out.hidden = h;
  return out;
}
// The layer with one role's set replaced, or removed when `privileges` is null.
function withSet(saved: SavedPrivileges, type: AccountType, role: string, privileges: string[] | null): SavedPrivileges {
  const ofType = { ...(saved.roles?.[type] ?? {}) };
  if (privileges === null) delete ofType[role]; else ofType[role] = privileges;
  return tidy({ ...(saved.roles ?? {}), [type]: ofType }, saved.added, saved);
}
// The layer with a standard role's own name set, or cleared when `name` is null.
function withName(saved: SavedPrivileges, type: AccountType, role: string, name: string | null): SavedPrivileges {
  const ofType = { ...(saved.renamed?.[type] ?? {}) };
  if (name === null) delete ofType[role]; else ofType[role] = name;
  return tidy(saved.roles, saved.added, { ...saved, renamed: { ...(saved.renamed ?? {}), [type]: ofType } });
}
// Rule (DECISIONS 453, 457): an older layer is brought up to date before it is changed, so its sets keep what they held.
function current(saved: SavedPrivileges): SavedPrivileges {
  if (!saved.roles || saved.areas === SETS_WITH_COSTS) return saved;
  const roles = Object.fromEntries(Object.entries(saved.roles).map(([type, sets]) => [type, Object.fromEntries(Object.entries(sets ?? {}).map(([role, ids]) => [role, type === "organisation" ? upToDate(ids, saved.areas) : ids]))]));
  return { ...saved, roles, areas: SETS_WITH_COSTS };
}
const withAdded = (saved: SavedPrivileges, type: AccountType, list: AddedRole[]): SavedPrivileges => tidy(saved.roles, { ...(saved.added ?? {}), [type]: list }, saved);

export function applyPrivilegeAction(saved: SavedPrivileges | undefined, raw: Record<string, unknown>, around: Around = {}): PrivilegeResult {
  const now = current(saved ?? {});
  const type = raw["type"];
  if (!isAccountType(type)) return { error: "Choose the account type." };
  const sets = roleSetsOf(type, around.below, now);
  const mine = now.added?.[type] ?? [];

  // --- Add a role ---
  if (raw["op"] === "add") {
    const name = cleanName(raw["name"]);
    if (name.length < 2) return { error: "Give the role a name." };
    if (sets.some((r) => r.name.toLowerCase() === name.toLowerCase())) return { error: "A role of this type already has that name." };
    if (mine.length >= MAX_ADDED) return { error: `There can be at most ${MAX_ADDED} added roles of one type.` };
    const from = raw["from"] === undefined || raw["from"] === "" ? undefined : sets.find((r) => r.id === raw["from"]);
    if (raw["from"] !== undefined && raw["from"] !== "" && !from) return { error: "The role to start from was not found." };
    // Rule (DECISIONS 454): a starting point fills the new role in; after that the role is simply what it holds.
    const starter = raw["start"] === undefined || raw["start"] === "" ? undefined : starterById(type, raw["start"]);
    if (raw["start"] !== undefined && raw["start"] !== "" && !starter) return { error: "That starting point was not found." };
    const base = `${around.mark ?? "p"}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "role"}`;
    let id = base;
    for (let n = 2; sets.some((r) => r.id === id); n++) id = `${base}-${n}`;
    const next = withAdded(now, type, [...mine, { id, name }]);
    const start = from?.privileges ?? starter?.privileges ?? [];
    return { value: start.length > 0 ? withSet(next, type, id, start) : next, note: `${typeName(type)}: role "${name}" added${from ? `, as a copy of ${from.name}` : starter ? `, starting from ${starter.name}` : ""}` };
  }

  const role = sets.find((r) => r.id === raw["role"]);
  if (!role) return { error: "That role was not found." };
  if (role.locked) return { error: "The Administrator always holds every privilege, so nobody can be locked out." };
  const label = `${typeName(type)}, ${role.name}`;

  // --- Rename or remove a role: one added here, or a standard role other than the Administrator (DECISIONS 454, 455) ---
  if (raw["op"] === "rename" || raw["op"] === "remove") {
    if (!role.editable) return { error: "This role can only have what it holds changed." };
    if (raw["op"] === "rename") {
      const name = cleanName(raw["name"]);
      if (name.length < 2) return { error: "Give the role a name." };
      if (sets.some((r) => r.id !== role.id && r.name.toLowerCase() === name.toLowerCase())) return { error: "A role of this type already has that name." };
      // A standard role keeps its id, so the people who hold it keep it; only its name in this layer changes.
      if (!role.own) return { value: withName(now, type, role.id, name === standardName(type, role.id) ? null : name), note: `${label}: renamed "${name}"` };
      return { value: withAdded(now, type, mine.map((a) => (a.id === role.id ? { ...a, name } : a))), note: `${label}: renamed "${name}"` };
    }
    const holders = around.holders?.(type, role.id) ?? 0;
    if (holders > 0) return { error: `${holders} ${holders === 1 ? "person holds" : "people hold"} this role. Give them another role first.` };
    if (!role.own) { const cleared = withName(withSet(now, type, role.id, null), type, role.id, null); return { value: tidy(cleared.roles, cleared.added, { ...cleared, hidden: { ...(cleared.hidden ?? {}), [type]: [...new Set([...(cleared.hidden?.[type] ?? []), role.id])] } }), note: `${label}: role removed` }; }
    return { value: withAdded(withSet(now, type, role.id, null), type, mine.filter((a) => a.id !== role.id)), note: `${label}: role removed` };
  }

  // --- Put a role back to its usual set ---
  if (raw["op"] === "reset") {
    if (role.own) return { error: "A role added here has no usual set to go back to." };
    return { value: withSet(now, type, role.id, null), note: `${label}: put back to its usual privileges` };
  }

  // --- Set the level of one subject: none, view, edit or delete (DECISIONS 433, 435) ---
  if (raw["op"] === "level") {
    const steps = privilegesOfType(type).filter((p) => p.ladder?.subject === raw["subject"]);
    const level = raw["level"];
    if (steps.length === 0) return { error: "That area was not found." };
    if (level !== "none" && !STEPS.includes(level as AreaStep)) return { error: "Choose None, View, Edit or Delete." };
    const upTo = STEPS.indexOf(level as AreaStep); // -1 for none
    const wanted = privilegesOfType(type).map((p) => p.id).filter((id) => { const step = steps.find((x) => x.id === id); return step ? STEPS.indexOf(step.ladder!.step) <= upTo : role.privileges.includes(id); });
    const usual = wanted.join("|") === role.usual.join("|");
    return { value: withSet(now, type, role.id, usual ? null : wanted), note: `${label}: ${steps[0]!.ladder!.name} set to ${LEVEL_WORDS[level as AreaLevel]}` };
  }

  // --- Switch one privilege ---
  if (raw["op"] === "set") {
    const privilege = privilegesOfType(type).find((p) => p.id === raw["privilege"]);
    if (!privilege) return { error: "That privilege does not belong to this type of account." };
    if (typeof raw["on"] !== "boolean") return { error: "A privilege is on or off." };
    const on = raw["on"];
    const wanted = privilegesOfType(type).map((p) => p.id).filter((id) => (id === privilege.id ? on : role.privileges.includes(id)));
    const usual = wanted.join("|") === role.usual.join("|");
    return { value: withSet(now, type, role.id, usual ? null : wanted), note: `${label}: "${privilege.name}" switched ${on ? "on" : "off"}` };
  }
  return { error: "That change is not known." };
}

/**
 * actions.ts
 *
 * What it does: the changes the OUTCOMES administrator can make to a role's privileges (DECISIONS 428): switch one privilege on or off for a role, or put a role back to its built-in set. Each answer carries a plain sentence for the change log.
 * Who calls it: the platform console's server action (modules/00-platform/privileges-handler.ts) and the tests. Depends on: catalogue.ts and role-sets.ts. Pure: the saved changes and the request in; the new saved changes and the sentence, or a refusal, out.
 *
 * Rules:
 * - Rule: the Administrator of each type cannot be changed (role-sets.ts).
 * - Rule: a role can only be given a privilege of its own account type.
 * - Rule: a role put back to exactly its built-in set is no longer kept as changed.
 */

import { ACCOUNT_TYPES, isAccountType, privilegesOfType, type AccountType } from "./catalogue.js";
import { roleSetsOf, type SavedPrivileges } from "./role-sets.js";

export type PrivilegeResult = { value: SavedPrivileges; note: string } | { error: string };

const typeName = (type: AccountType): string => ACCOUNT_TYPES.find((t) => t.id === type)?.name ?? type;

// Keeps the saved changes with one role's set replaced, or removed when it is back to its built-in set.
function withRole(saved: SavedPrivileges, type: AccountType, role: string, privileges: string[] | null): SavedPrivileges {
  const ofType = { ...(saved.roles?.[type] ?? {}) };
  if (privileges === null) delete ofType[role]; else ofType[role] = privileges;
  const roles = { ...(saved.roles ?? {}), [type]: ofType };
  if (Object.keys(ofType).length === 0) delete roles[type];
  return Object.keys(roles).length === 0 ? {} : { roles };
}

export function applyPrivilegeAction(saved: SavedPrivileges | undefined, raw: Record<string, unknown>): PrivilegeResult {
  const now = saved ?? {};
  const type = raw["type"];
  if (!isAccountType(type)) return { error: "Choose the account type." };
  const role = roleSetsOf(type, now).find((r) => r.id === raw["role"]);
  if (!role) return { error: "That role was not found." };
  if (role.locked) return { error: "The Administrator always holds every privilege, so nobody can be locked out." };
  const label = `${typeName(type)}, ${role.name}`;

  if (raw["op"] === "reset") return { value: withRole(now, type, role.id, null), note: `${label}: put back to its usual privileges` };

  if (raw["op"] === "set") {
    const privilege = privilegesOfType(type).find((p) => p.id === raw["privilege"]);
    if (!privilege) return { error: "That privilege does not belong to this type of account." };
    if (typeof raw["on"] !== "boolean") return { error: "A privilege is on or off." };
    const on = raw["on"];
    const wanted = privilegesOfType(type).map((p) => p.id).filter((id) => (id === privilege.id ? on : role.privileges.includes(id)));
    const usual = wanted.join("|") === role.usual.join("|");
    return { value: withRole(now, type, role.id, usual ? null : wanted), note: `${label}: "${privilege.name}" switched ${on ? "on" : "off"}` };
  }
  return { error: "That change is not known." };
}

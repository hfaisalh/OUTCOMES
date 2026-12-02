/**
 * org-people.ts
 *
 * What it does: a partner or a funder managing its own people (DECISIONS 417, 421). Its administrator adds people, sets each one's role (from the roles of its type), pauses or resumes them, gives a temporary password, and removes them.
 * Who calls it: funder-users.ts (a funder's people) and the partner handler (a partner's people), and the tests. Depends on: logins.ts (the accounts and passwords). Pure apart from hashing a password.
 * Data flow: every account of the organisation, which partner or funder is asking, and the request in; every account (changed) and a message out.
 *
 * Rules:
 * - Rule: a partner or funder reaches only its own people: accounts of its type with its own id. It can never make or change a staff account, or another partner's or funder's.
 * - Rule: it always keeps one active administrator, so it cannot lock itself out.
 * - Rule: a new person chooses their own password at their first sign-in, as everywhere.
 */

import { addLogin, isActive, normEmail, publicOf, removeLogin, resetPassword, type Login, type PublicLogin } from "./logins.js";

export interface Kind { role: string; id: string; idField: "partnerId" | "funderId"; prefix: string; isAccess: (x: unknown) => boolean; accessOf: (x: unknown) => string }

const mineOf = (all: Login[], k: Kind): Login[] => all.filter((l) => l.role === k.role && l[k.idField] === k.id);
const keepsAdmin = (all: Login[], k: Kind): boolean => mineOf(all, k).some((l) => k.accessOf(l.access) === "admin" && isActive(l));
export const peopleOf = (all: Login[], k: Kind): PublicLogin[] => mineOf(all, k).map(publicOf);

export function applyPeopleAction(all: Login[], k: Kind, b: Record<string, unknown>): { value: Login[]; message: string } | { error: string } | null {
  const action = String(b["action"] ?? "");
  if (!action.startsWith(k.prefix)) return null;
  const what = action.slice(k.prefix.length);
  if (what === "add") {
    if (!k.isAccess(b["access"])) return { error: "Choose a role." };
    const r = addLogin(all, { email: b["email"], name: b["name"], role: k.role, [k.idField]: k.id, access: b["access"], password: b["password"] }, k.idField === "partnerId" ? [k.id] : [], k.idField === "funderId" ? [k.id] : []);
    if ("error" in r) return r;
    const added = r.value[r.value.length - 1] as Login;
    return { value: r.value.map((l) => (l === added ? { ...l, access: k.accessOf(b["access"]), mustChange: true } : l)), message: `${added.name} was added. Tell them the temporary password in person or by phone; they choose their own at their first sign-in.` };
  }
  const email = normEmail(b["email"]);
  const cur = mineOf(all, k).find((l) => l.email === email);
  if (!cur) return { error: "That person is not one of yours." };
  let next: Login[];
  let message: string;
  if (what === "access") {
    if (!k.isAccess(b["access"])) return { error: "Choose a role." };
    next = all.map((l) => (l === cur ? { ...l, access: k.accessOf(b["access"]) } : l)); message = "Saved.";
  } else if (what === "active") {
    if (typeof b["active"] !== "boolean") return { error: "A person is on or off." };
    next = all.map((l) => (l === cur ? { ...l, active: b["active"] as boolean } : l)); message = b["active"] ? "Resumed." : "Paused: they can no longer sign in.";
  } else if (what === "reset") {
    const r = resetPassword(all, email, b["password"]);
    if ("error" in r) return r;
    next = r.value; message = "Temporary password set. They choose their own at their next sign-in.";
  } else if (what === "remove") {
    next = removeLogin(all, email); message = `${cur.name} was removed.`;
  } else return { error: "That request is not understood." };
  if (keepsAdmin(all, k) && !keepsAdmin(next, k)) return { error: "Keep at least one active administrator, so your organisation can always manage its people." };
  return { value: next, message };
}

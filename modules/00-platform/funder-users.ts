/**
 * funder-users.ts
 *
 * What it does: a funder managing its own people (DECISIONS 417, 421). A funder is an organisation, so its administrator can add people, set each one's role (administrator, programmes manager, manager, compliance manager), switch them off or on, give a temporary password, and remove them.
 * Who calls it: the funder handler (funder-handler.ts) and the tests. Depends on: logins.ts (the accounts and passwords) and the funder levels. Pure apart from hashing a password.
 * Data flow: every account of the organisation, the funder's id and the request in; every account (changed) and a message out.
 *
 * Rules:
 * - Rule: a funder reaches only its own people: accounts of role funder with its own id. It can never make or change a staff, partner or another funder's account.
 * - Rule: a funder always keeps one active administrator, so it cannot lock itself out.
 * - Rule: a new person chooses their own password at their first sign-in, as everywhere.
 */

import { FUNDER_ROLE, funderAccessOf, isFunderAccess } from "../29-proposals/funder-access.js";
import { addLogin, isActive, normEmail, publicOf, removeLogin, resetPassword, type Login, type PublicLogin } from "./logins.js";

const mineOf = (all: Login[], funderId: string): Login[] => all.filter((l) => l.role === FUNDER_ROLE && l.funderId === funderId);
const keepsAdmin = (all: Login[], funderId: string): boolean => mineOf(all, funderId).some((l) => l.access === "admin" && isActive(l));
export const funderPeople = (all: Login[], funderId: string): PublicLogin[] => mineOf(all, funderId).map(publicOf);

export function applyFunderUserAction(all: Login[], funderId: string, b: Record<string, unknown>): { value: Login[]; message: string } | { error: string } | null {
  const action = String(b["action"] ?? "");
  if (!action.startsWith("fnu-")) return null;
  if (action === "fnu-add") {
    const r = addLogin(all, { email: b["email"], name: b["name"], role: FUNDER_ROLE, funderId, access: b["access"], password: b["password"] }, [], [funderId]);
    if ("error" in r) return r;
    const added = r.value[r.value.length - 1] as Login;
    return { value: r.value.map((l) => (l === added ? { ...l, mustChange: true } : l)), message: `${added.name} was added. Tell them the temporary password in person or by phone; they choose their own at their first sign-in.` };
  }
  const email = normEmail(b["email"]);
  const cur = mineOf(all, funderId).find((l) => l.email === email);
  if (!cur) return { error: "That person is not one of yours." };
  let next: Login[];
  let message: string;
  if (action === "fnu-access") {
    if (!isFunderAccess(b["access"])) return { error: "Choose a role." };
    next = all.map((l) => (l === cur ? { ...l, access: funderAccessOf(b["access"]) } : l)); message = "Saved.";
  } else if (action === "fnu-active") {
    if (typeof b["active"] !== "boolean") return { error: "A person is on or off." };
    next = all.map((l) => (l === cur ? { ...l, active: b["active"] as boolean } : l)); message = b["active"] ? "Switched on." : "Switched off: they can no longer sign in.";
  } else if (action === "fnu-reset") {
    const r = resetPassword(all, email, b["password"]);
    if ("error" in r) return r;
    next = r.value; message = "Temporary password set. They choose their own at their next sign-in.";
  } else if (action === "fnu-remove") {
    next = removeLogin(all, email); message = `${cur.name} was removed.`;
  } else return { error: "That request is not understood." };
  if (keepsAdmin(all, funderId) && !keepsAdmin(next, funderId)) return { error: "Keep at least one active administrator, so your organisation can always manage its people." };
  return { value: next, message };
}

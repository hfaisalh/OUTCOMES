/**
 * funder-access.ts
 *
 * What it does: the roles of a funder's people and what each may do (DECISIONS 417, roles from DECISIONS 421). A funder is an organisation, so it has several people: an Administrator (approves, and manages the funder's own people), a Programmes manager and a Manager (approve), and a Compliance manager (sees everything, approves nothing).
 * Who calls it: modules/00-platform/logins.ts (the permissions a funder account signs in with), account-types.ts, the funder handler and the funder's screen. Depends on: nothing. Pure.
 *
 * Rules:
 * - Rule: a funder's sign-in holds only funder permissions and the id of its one funder. It never reaches a staff page or another funder's proposals.
 * - Rule: every role sees the same: the funder's own proposals, their progress and the reports of their beneficiaries and outcomes, as a donor sees them. Never the partners, their prices or MWF's margin.
 * - Rule (DECISIONS 428): these are each role's usual permissions; the OUTCOMES administrator may change what a role other than the Administrator holds (modules/30-privileges).
 * - Rule: an older role name is read as its new one (approver as Programmes manager, viewer as Compliance manager), so no account needs changing.
 */

export const FUNDER_ROLE = "funder";
export const FUNDER_PERMISSION = "outcomes.funder"; // held only by a funder's sign-in, never by staff roles
export const FUNDER_APPROVE = "outcomes.funder_approve"; // may approve or decline a proposal or an amendment
export const FUNDER_USERS = "outcomes.funder_users"; // may add and manage the funder's own people

export type FunderAccess = "admin" | "programmes" | "manager" | "compliance";
export const FUNDER_ACCESS: { id: FunderAccess; name: string; what: string }[] = [
  { id: "admin", name: "Administrator", what: "Approves proposals and amendments, and adds and manages the funder's own people." },
  { id: "programmes", name: "Programmes manager", what: "Approves proposals and amendments." },
  { id: "manager", name: "Manager", what: "Approves proposals and amendments." },
  { id: "compliance", name: "Compliance manager", what: "Sees the proposals, progress and reports, and approves nothing." },
];
// Rule: the role of a funder account, the older names read as their new ones; anything else is the safest, Compliance manager.
export function funderAccessOf(x: unknown): FunderAccess {
  if (x === "approver") return "programmes";
  if (x === "viewer") return "compliance";
  return FUNDER_ACCESS.some((a) => a.id === x) ? (x as FunderAccess) : "compliance";
}
export const isFunderAccess = (x: unknown): x is FunderAccess => FUNDER_ACCESS.some((a) => a.id === x) || x === "approver" || x === "viewer";

// The permissions a funder account signs in with. "access" lets it open OUTCOMES at all; the rest say what it may do there.
export function funderPermsFor(access: string, accessPermission: string): string[] {
  const a = funderAccessOf(access);
  return [accessPermission, FUNDER_PERMISSION, ...(a !== "compliance" ? [FUNDER_APPROVE] : []), ...(a === "admin" ? [FUNDER_USERS] : [])];
}

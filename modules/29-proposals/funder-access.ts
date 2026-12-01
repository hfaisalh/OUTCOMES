/**
 * funder-access.ts
 *
 * What it does: what a funder's sign-in may do (DECISIONS 417). A funder is an organisation, so it has several people, each with an access level: an administrator (approves, and manages the funder's own people), an approver (approves) or a viewer (reads only).
 * Who calls it: modules/00-platform/logins.ts (the permissions a funder account signs in with), the funder handler and the funder's screen. Depends on: nothing. Pure.
 *
 * Rules:
 * - Rule: a funder's sign-in holds only funder permissions and the id of its one funder. It never reaches a staff page or another funder's proposals.
 * - Rule: every level sees the same: the funder's own proposals, their progress and the reports of their beneficiaries and outcomes, as a donor sees them. Never the partners, their prices or MWF's margin.
 */

export const FUNDER_ROLE = "funder";
export const FUNDER_PERMISSION = "outcomes.funder"; // held only by a funder's sign-in, never by staff roles
export const FUNDER_APPROVE = "outcomes.funder_approve"; // may approve or decline a proposal or an amendment
export const FUNDER_USERS = "outcomes.funder_users"; // may add and manage the funder's own people

export type FunderAccess = "admin" | "approver" | "viewer";
export const FUNDER_ACCESS: { id: FunderAccess; name: string; what: string }[] = [
  { id: "admin", name: "Administrator", what: "Approves proposals and amendments, and adds and manages the funder's own people." },
  { id: "approver", name: "Approver", what: "Approves proposals and amendments." },
  { id: "viewer", name: "Viewer", what: "Sees the proposals, progress and reports, and approves nothing." },
];
export const isFunderAccess = (x: unknown): x is FunderAccess => x === "admin" || x === "approver" || x === "viewer";

// The permissions a funder account signs in with. "access" lets it open OUTCOMES at all; the rest say what it may do there.
export function funderPermsFor(access: FunderAccess, accessPermission: string): string[] {
  return [accessPermission, FUNDER_PERMISSION, ...(access !== "viewer" ? [FUNDER_APPROVE] : []), ...(access === "admin" ? [FUNDER_USERS] : [])];
}

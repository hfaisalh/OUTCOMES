/**
 * org-kinds.ts
 *
 * What it does: the three states an organisation can be in (DECISIONS 469), and which moves between them are allowed.
 * Who calls it: the platform console's requests (modules/00-platform/signin-handler.ts), the sending of donor messages and the pick-up, and the console's screens.
 * Depends on: nothing. Pure: a state in, an answer out.
 *
 * Rules (from Faisal, 03/12/26):
 * - Rule: Sandbox is for invented data. It is never turned into a Stage or a Live organisation, so invented records can never become real ones.
 * - Rule: Stage holds real data and the real setup, tried out before going live. Nothing leaves it: no message to a donor, nothing reported back to a CRM.
 * - Rule: a Sandbox may send, as before: its donors are invented, and it is where a CRM's own sandbox is tried, report-back included.
 * - Rule: a Stage is made Live in place, so its setup is carried over and never built twice. It is a deliberate step of its own, never a side effect of saving.
 * - Rule: a Live organisation may be moved back to Stage. Neither Stage nor Live is ever turned into a Sandbox, because a sandbox can be deleted.
 * - The saved word for Live is "production" and for Sandbox "test", as before this decision, so nothing saved had to change.
 */

export type OrgKind = "production" | "stage" | "test";
export const ORG_KINDS: { id: OrgKind; label: string; what: string }[] = [
  { id: "test", label: "Sandbox", what: "invented data only" },
  { id: "stage", label: "Stage", what: "real data, tried out, nothing sent out" },
  { id: "production", label: "Live", what: "real data, in use" },
];
export const kindLabel = (k: OrgKind | undefined): string => ORG_KINDS.find((x) => x.id === (k ?? "production"))!.label;

/** What was asked for, read safely. Anything not understood is Live, the state every organisation had before states existed. */
export const kindOf = (value: unknown): OrgKind => (value === "test" || value === "stage" ? value : "production");

/** "" when the move is allowed, else why not. `makeLive` is the deliberate step that turns a Stage into Live. */
export function kindMove(from: OrgKind, to: OrgKind, makeLive = false): string {
  if (from === to) return "";
  if (from === "test") return "A sandbox holds invented data, so it cannot become a Stage or a Live organisation. Make a new Stage instead.";
  if (to === "test") return "An organisation with real data cannot be turned into a sandbox, because a sandbox can be deleted.";
  if (from === "stage" && to === "production" && !makeLive) return "A Stage goes live with the Make this stage live button, not by changing its kind.";
  return "";
}

/** Nothing leaves a Stage: no donor message, nothing reported back to a CRM. It holds real donors and is not live yet. */
export const sendsOut = (k: OrgKind | undefined): boolean => k !== "stage";

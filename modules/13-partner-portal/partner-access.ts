/**
 * partner-access.ts
 *
 * What it does: the roles of a partner's own people (DECISIONS 421): an Administrator (everything, including answering batches and managing the partner's people), a Field officer (beneficiaries, progress and costs on the ground) and a Viewer (reads only). A partner that needs another role asks the OUTCOMES administrator.
 * Who calls it: modules/00-platform/logins.ts (the permissions a partner account signs in with), account-types.ts, the partner handler and the partner's screen. Depends on: scope.ts (the partner permissions). Pure.
 *
 * Rule: a partner account made before roles existed is an Administrator, so nobody loses what they could do.
 * Rule (DECISIONS 428): these are each role's usual permissions; the OUTCOMES administrator may change what the Field officer and the Viewer hold (modules/30-privileges).
 */

import { PARTNER_PERMISSIONS } from "./scope.js";

export type PartnerAccess = "admin" | "field" | "viewer";
export const PARTNER_FIELD = "outcomes.partner_field"; // may add and complete beneficiaries, record progress and costs
export const PARTNER_MANAGE = "outcomes.partner_manage"; // may answer batches, agreements and price requests, and edit the partner's profile
export const PARTNER_USERS = "outcomes.partner_users"; // may add and manage the partner's own people

export const PARTNER_ACCESS: { id: PartnerAccess; name: string; what: string }[] = [
  { id: "admin", name: "Administrator", what: "Everything: answers batches, agreements and price requests, works with beneficiaries, and manages the partner's own people." },
  { id: "field", name: "Field officer", what: "Adds and completes beneficiaries, records progress and costs. Does not answer batches or manage people." },
  { id: "viewer", name: "Viewer", what: "Sees the partner's work and changes nothing." },
];
export const partnerAccessOf = (x: unknown): PartnerAccess => (x === "field" || x === "viewer" ? x : "admin");
export const isPartnerAccess = (x: unknown): x is PartnerAccess => x === "admin" || x === "field" || x === "viewer";

// The permissions a partner account signs in with: the partner's own two, then what its role adds.
export function partnerPermsFor(access: unknown): string[] {
  const a = partnerAccessOf(access);
  return [...PARTNER_PERMISSIONS, ...(a !== "viewer" ? [PARTNER_FIELD] : []), ...(a === "admin" ? [PARTNER_MANAGE, PARTNER_USERS] : [])];
}

// --- What each request on the partner's screen needs (DECISIONS 421) ---
// Rule: answering (batches, agreements, price requests) and the profile need the Administrator; beneficiaries, uploads and costs need a Field officer or the Administrator; the partner's people need the Administrator; reading messages needs nothing more. "" means nothing more than being the partner.
export function partnerActionNeeds(action: string): string {
  if (action === "msg-read") return "";
  if (action.startsWith("pnu-")) return PARTNER_USERS;
  if (action === "ben-remove") return PARTNER_MANAGE; // Rule (DECISIONS 508): only the partner's administrator removes a beneficiary the partner entered
  if (action.startsWith("ben-") || action.startsWith("cost-")) return PARTNER_FIELD;
  return PARTNER_MANAGE; // profile-set, agr-*, prq-answer and the answers to batches, delegating included
}
export const NEEDS_WORDS: Record<string, string> = {
  [PARTNER_USERS]: "Only your administrator can manage your people.",
  [PARTNER_FIELD]: "Your role only views. Ask your administrator.",
  [PARTNER_MANAGE]: "Only your administrator can answer this. Ask them.",
};

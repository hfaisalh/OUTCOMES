/**
 * status.ts
 *
 * What it does: where a proposal stands, in one word for the list and a line for its header (DECISIONS 414).
 * Who calls it: the Proposals page and window, and the tests. Depends on: types.ts, proposals.ts and terms.ts. Pure.
 *
 * Rule: worked out from the proposal itself, never stored, so it can never disagree with what the proposal holds.
 */

import { approvedVersion, isApproved, latest } from "./proposals.js";
import { nextForPayment } from "./terms.js";
import type { Proposal } from "./types.js";

export type ProposalStatus = "draft" | "with-funder" | "declined" | "choosing-partners" | "waiting-payment" | "in-delivery" | "closed";
export const STATUS_WORDS: Record<ProposalStatus, string> = { draft: "Draft", "with-funder": "With the funder", declined: "Declined by the funder", "choosing-partners": "Choosing partners", "waiting-payment": "Waiting for payment", "in-delivery": "In delivery", closed: "Closed" };

export function statusOf(p: Proposal): ProposalStatus {
  if (p.closeOut) return "closed";
  if (approvedVersion(p) === 0) return latest(p).status === "sent" ? "with-funder" : latest(p).status === "declined" ? "declined" : "draft";
  if (p.lines.some((l) => isApproved(p, l) && !l.closed && !l.partnerId)) return "choosing-partners";
  return p.tranches.some((t) => t.releasedAt) ? "in-delivery" : "waiting-payment";
}

// An amendment in progress, said beside the status: "Amendment 2 with the funder".
export function amendmentNote(p: Proposal): string {
  const v = latest(p);
  if (v.n === 1 || v.status === "approved") return "";
  return `Amendment ${v.n - 1} ${v.status === "sent" ? "with the funder" : v.status === "declined" ? "declined" : "in draft"}`;
}

// The next thing to happen, in words.
export function nextStep(p: Proposal): string {
  const s = statusOf(p);
  if (s === "draft") return p.lines.length === 0 ? "Add lines from the funder's catalogue." : "Send it to the funder for approval.";
  if (s === "with-funder") return "Record the funder's answer.";
  if (s === "declined") return "Put it right and send it again.";
  if (s === "choosing-partners") return "Ask partners for prices and choose one for each line.";
  if (s === "closed") return "";
  const t = nextForPayment(p);
  if (!t) return s === "in-delivery" ? "Every payment term is released. Close it once the work is complete." : "Add a payment term.";
  return t.milestone && !t.milestoneMet ? `Next payment (${t.label}) once: ${t.milestone}.` : `Waiting for ${t.label}: ${t.amount} ${p.currency}.`;
}

/**
 * mandates.ts
 *
 * What it does: a board mandate (DECISIONS 515): the board's decision to spend an amount on named benefits in a country, written once, checked, and signed by as many signatories as the governance protocol asks for that amount. Only an approved mandate can have a call for proposal.
 * Who calls it: actions.ts (the requests gov-mandate-*) and the screens. Depends on: forms.ts, templates.ts, protocol.ts. Pure.
 * Data flow: the mandates, the protocol, who is asking and when in; the new list out, or the reason it is refused.
 *
 * Rules:
 * - Rule: a mandate is changed only while it is a draft. Sending it for signature freezes it; to change it, it is taken back to draft, which clears its signatures.
 * - Rule: it can be sent for signature only when every required field is filled, every alignment check is yes, the two budget shares do not exceed 100, the end is after the start, and the protocol names who may sign.
 * - Rule: the number of signatures needed is fixed when it is sent, from the protocol and the amount, so a later change to the protocol does not move a decision in progress.
 * - Rule: only a named signatory signs, and only once. The last signature needed approves it.
 * - Rule: a signatory may decline, with a reason. A declined mandate is kept as a record.
 * - Rule: only a draft can be removed. A decision that was signed or declined is a record.
 */

import { cleanForm, emptyForm, fieldsOf, missingOf, num, type FormData } from "./forms.js";
import { isSignatory, protocolReady, signaturesNeeded } from "./protocol.js";
import { MANDATE } from "./templates.js";
import type { Mandate, Stamp } from "./types.js";

export const MANDATE_WORDS: Record<Mandate["status"], string> = { draft: "Draft", signing: "Waiting for signatures", approved: "Approved", declined: "Declined" };
export const refOf = (prefix: string, n: number): string => `${prefix}-${String(n).padStart(4, "0")}`;

export function newMandate(n: number, who: Stamp): Mandate {
  return { id: `man${n}`, ref: refOf("MAN", n), form: emptyForm(), status: "draft", needed: 0, signatures: [], made: who };
}

export function saveMandate(m: Mandate, sent: unknown): { value: Mandate } | { error: string } {
  if (m.status !== "draft") return { error: "This mandate is no longer a draft. Take it back to draft to change it." };
  const r = cleanForm(MANDATE, m.form, sent);
  return "error" in r ? r : { value: { ...m, form: r.value } };
}

// --- What stops a mandate from being sent for signature ---
export const CHECKS = fieldsOf(MANDATE).filter((f) => f.id.startsWith("chk."));
export function mandateProblems(form: FormData, protocol: FormData): string[] {
  const out = missingOf(MANDATE, form).map((x) => `Still needed: ${x}`);
  for (const c of CHECKS) if (form.values[c.id] === "no") out.push(`Alignment check failed: ${c.label}`);
  if (num(form, "direct") + num(form, "support") > 100) out.push("The share for direct delivery and the share for support add up to more than 100.");
  const start = form.values["start"] ?? "", end = form.values["end"] ?? "";
  if (start !== "" && end !== "" && end < start) out.push("The latest end is before the earliest start.");
  if (form.values["amount"] !== undefined && num(form, "amount") <= 0) out.push("The amount must be more than zero.");
  if (!protocolReady(protocol)) out.push("The governance protocol does not yet say who may sign. Set it on the Protocol tab.");
  return out;
}

// --- The average context risk, 1 to 5, and its words ---
const RISKS = ["risk.political", "risk.economic", "risk.social", "risk.technical", "risk.legal", "risk.environment"];
export function contextRisk(form: FormData): { average: number; level: "Low" | "Medium" | "High" | "" } {
  const rated = RISKS.map((id) => Number(form.values[id] ?? "")).filter((n) => n >= 1);
  if (rated.length === 0) return { average: 0, level: "" };
  const average = Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10;
  return { average, level: average >= 3.5 ? "High" : average >= 2.5 ? "Medium" : "Low" };
}

// --- The steps of a mandate ---
export function sendMandate(m: Mandate, protocol: FormData, who: Stamp): { value: Mandate } | { error: string } {
  if (m.status !== "draft") return { error: "Only a draft can be sent for signature." };
  const problems = mandateProblems(m.form, protocol);
  if (problems.length > 0) return { error: `It cannot be sent yet. ${problems.slice(0, 4).join(" ")}${problems.length > 4 ? ` And ${problems.length - 4} more.` : ""}` };
  return { value: { ...m, status: "signing", needed: signaturesNeeded(protocol, num(m.form, "amount")), signatures: [], sent: who } };
}
export function signMandate(m: Mandate, protocol: FormData, who: Stamp): { value: Mandate } | { error: string } {
  if (m.status !== "signing") return { error: "This mandate is not waiting for signatures." };
  if (!isSignatory(protocol, who.by)) return { error: "Only a signatory named in the governance protocol can sign. Your name is not on that list." };
  if (m.signatures.some((s) => s.name.trim().toLowerCase() === who.by.trim().toLowerCase())) return { error: "You have already signed this mandate." };
  const signatures = [...m.signatures, { name: who.by, at: who.at }];
  const done = signatures.length >= m.needed;
  return { value: { ...m, signatures, ...(done ? { status: "approved" as const, decidedAt: who.at } : {}) } };
}
export function declineMandate(m: Mandate, protocol: FormData, why: unknown, who: Stamp): { value: Mandate } | { error: string } {
  if (m.status !== "signing") return { error: "This mandate is not waiting for signatures." };
  if (!isSignatory(protocol, who.by)) return { error: "Only a signatory named in the governance protocol can decline." };
  const reason = typeof why === "string" ? why.trim().slice(0, 500) : "";
  if (reason === "") return { error: "Say why it is declined, so the reason is on the record." };
  return { value: { ...m, status: "declined", declined: { by: who.by, at: who.at, why: reason }, decidedAt: who.at } };
}
export function reopenMandate(m: Mandate, hasCall: boolean): { value: Mandate } | { error: string } {
  if (m.status === "draft") return { error: "It is already a draft." };
  if (hasCall) return { error: "A call for proposal was made from this mandate, so it can no longer be changed. Make a new mandate instead." };
  const { declined: _d, sent: _s, decidedAt: _a, ...rest } = m;
  return { value: { ...rest, status: "draft", needed: 0, signatures: [] } };
}
export const signaturesLeft = (m: Mandate): number => Math.max(0, m.needed - m.signatures.length);

/**
 * kept.ts
 *
 * What it does: removing a beneficiary without losing them (DECISIONS 508). A removed record leaves every list but is kept, whole, with who removed
 * it, when and why. Only a person allowed to delete can open a kept record, each opening is written down with its reason, and it can be put back.
 * Who calls it: beneficiaries.ts (the staff's ben-remove requests), modules/13-partner-portal/entry.ts (the partner's), the server, which never sends
 * a kept record to a page unasked, and erasure.ts (erasing for good, when the law requires it).
 * Depends on: the register's types only. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: whoever entered a beneficiary may remove them. Staff remove what staff entered; a partner removes what it entered. The other side can only switch Active off.
 * - Rule: removing never deletes. A beneficiary's record may be needed years later (an inquiry, a safeguarding question), so it is kept for as long as the organisation exists.
 * - Rule: a beneficiary who is enrolled, or in a household, is not removed: end the enrolment first, so the gift can go to another beneficiary.
 * - Rule: a reason is always given. Opening a kept record needs a reason too, and is logged on the record.
 */

import type { Beneficiary, Register } from "./beneficiaries.js";

// --- The shape ---
export type Side = "staff" | "partner";
export const REMOVE_REASONS = [
  { id: "mistake", label: "Entered by mistake" },
  { id: "duplicate", label: "The same person is recorded twice" },
  { id: "left", label: "Left the programme" },
  { id: "asked", label: "The person or their guardian asked for it" },
  { id: "other", label: "Another reason (say which)" },
] as const;
export type RemoveReason = (typeof REMOVE_REASONS)[number]["id"];
export const reasonLabel = (id: string): string => REMOVE_REASONS.find((r) => r.id === id)?.label ?? id;

export interface Opening { at: string; by: string; reason: string }
export interface KeptRecord { record: Beneficiary; reason: RemoveReason; note: string; by: string; side: Side; at: string; opened: Opening[] }
// What a page is sent about a kept record before anyone opens it: nothing that says who the person is.
export interface KeptSummary { id: string; kind: Beneficiary["kind"]; reason: RemoveReason; side: Side; at: string; opened: number }

export const keptOf = (reg: Register): KeptRecord[] => reg.kept ?? [];
export const keptSummaries = (reg: Register): KeptSummary[] => keptOf(reg).map((k) => ({ id: k.record.id, kind: k.record.kind, reason: k.reason, side: k.side, at: k.at, opened: k.opened.length }));
/** The register as a page may be sent it: the kept records left out, only their summaries beside it. */
export const withoutKept = (reg: Register): Register & { keptList: KeptSummary[] } => { const { kept: _k, ...rest } = reg; return { ...rest, keptList: keptSummaries(reg) }; };

// --- Who entered a record ---
/**
 * Rule: a record says who entered it. One saved before this was recorded is read as the partner's when it carries the partner's own ID for it
 * (only a partner types that), and as staff's otherwise.
 */
export const enteredByOf = (b: Pick<Beneficiary, "enteredBy" | "partnerId" | "partnerRef">): Side => b.enteredBy ?? (b.partnerId !== "" && b.partnerRef !== "" ? "partner" : "staff");

export interface Remover { side: Side; name: string; partnerId?: string }
/** "" when this person's side may remove the record, or why not, in words for the screen. */
export function removeRefusal(b: Beneficiary, who: Remover, partnerName = "the partner"): string {
  const owner = enteredByOf(b);
  if (who.side === "partner" && b.partnerId !== (who.partnerId ?? "")) return "That beneficiary was not found.";
  if (owner === who.side) return "";
  return owner === "partner"
    ? `${b.name} was entered by ${partnerName}, so only they can remove the record. You can switch Active off instead.`
    : `${b.name} was entered by the organisation, so only they can remove the record. Ask them.`;
}

// --- Removing: out of the lists, kept ---
type Result = { value: Register; id: string; message?: string } | { error: string };
export function removeToKept(reg: Register, id: string, held: number, who: Remover, input: { reason: unknown; note: unknown }, at: string, partnerName?: string): Result {
  const r = reg.records.find((x) => x.id === id);
  if (!r) return { error: "That beneficiary was not found." };
  const no = removeRefusal(r, who, partnerName);
  if (no !== "") return { error: no };
  const home = reg.records.find((x) => x.kind === "household" && x.memberIds.includes(id));
  if (home) return { error: `${r.name} is in the household ${home.name} (${home.id}). Take them out of it first.` };
  if (held > 0) return { error: `${r.name} is enrolled ${held} time${held === 1 ? "" : "s"}. End the enrolment first, so the gift can go to another beneficiary, then remove the record.` };
  const reason = REMOVE_REASONS.find((x) => x.id === input.reason)?.id;
  if (!reason) return { error: "Choose why the record is being removed." };
  const note = String(input.note ?? "").trim().slice(0, 300);
  if (reason === "other" && note === "") return { error: "Say the reason in a few words." };
  const kept: KeptRecord = { record: r, reason, note, by: who.name, side: who.side, at, opened: [] };
  return { value: { ...reg, records: reg.records.filter((x) => x.id !== id), kept: [...keptOf(reg), kept] }, id, message: `${r.name} (${id}) was removed from the lists. The record is kept and can be opened by a person allowed to delete.` };
}

// --- Opening a kept record, and putting it back ---
/** Rule: a kept record is read only with a reason, and every reading is written on the record: who, when, why. */
export function openKept(reg: Register, id: string, by: string, reason: unknown, at: string): { value: Register; kept: KeptRecord } | { error: string } {
  const k = keptOf(reg).find((x) => x.record.id === id);
  if (!k) return { error: "That removed record was not found." };
  const why = String(reason ?? "").trim().slice(0, 300);
  if (why.length < 5) return { error: "Say why you need to open this record, in a few words. It is written on the record." };
  const next: KeptRecord = { ...k, opened: [...k.opened, { at, by, reason: why }] };
  return { value: { ...reg, kept: keptOf(reg).map((x) => (x.record.id === id ? next : x)) }, kept: next };
}

/** Rule: a record removed by mistake is put back as it was, inactive, so nothing starts again by itself. */
export function restoreKept(reg: Register, id: string): Result {
  const k = keptOf(reg).find((x) => x.record.id === id);
  if (!k) return { error: "That removed record was not found." };
  return { value: { ...reg, records: [...reg.records, { ...k.record, status: "inactive" }], kept: keptOf(reg).filter((x) => x.record.id !== id) }, id, message: `${k.record.name} (${id}) is back in the register, inactive. Switch Active on when they are to be supported again.` };
}

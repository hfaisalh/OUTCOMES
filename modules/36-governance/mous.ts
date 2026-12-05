/**
 * mous.ts
 *
 * What it does: a memorandum of understanding between this organisation and another (DECISIONS 516, 517): written as a form, signed on our side as the protocol asks, countersigned by the other side, then standing for its term. It is frozen once sent for signature, and a change after that is a new version.
 * Who calls it: actions.ts (the requests gov-mou-*), files.ts users through actions (a due diligence approval needs a current MoU) and the screens. Depends on: forms.ts, mou-template.ts, protocol.ts. Pure.
 * Data flow: the MoUs, the protocol, who is asking and when in; the new list out, or the reason it is refused.
 *
 * Rules:
 * - Rule: an MoU belongs to one organisation in the library (a partner, a funder or another). One organisation has at most one MoU in progress and one in force.
 * - Rule: it is changed only while it is a draft. Sending it for signature freezes what is written; that frozen form is what both sides sign.
 * - Rule: on our side it needs the most signatures any band of the protocol asks for, since it commits the whole organisation and has no amount of its own.
 * - Rule: it is in force only when the other side's signature is recorded too, with who signed and on what day. It then stands for its term in years, counted from the later of the two signing days, and is "due" in its last 90 days.
 * - Rule: on their terms, our clauses are not needed; their reference and the main points are.
 * - Rule: a new version is a new MoU that names the one it replaces. When the new one comes into force, the old one ends.
 * - Rule: only a draft is removed. An MoU that was signed is ended with a reason and kept.
 */

import { cleanForm, addDaysTo, missingOf, type FormData } from "./forms.js";
import { CLAUSES, defaultMouValues, isTheirs, MOU } from "./mou-template.js";
import { bandsOf, isSignatory, protocolReady, signatoriesOf } from "./protocol.js";
import type { Mou, Stamp, SubjectKind } from "./types.js";

export const DUE_DAYS = 90;
export const MOU_WORDS: Record<Mou["status"], string> = { draft: "Draft", signing: "Waiting for our signatures", countersign: "Waiting for their signature", signed: "In force", ended: "Ended" };
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

// The MoUs of one organisation in the library.
export const mousFor = (all: Mou[], kind: SubjectKind, refId: string, name: string): Mou[] => all.filter((m) => (refId !== "" ? m.kind === kind && m.refId === refId : m.refId === "" && same(m.name, name)));

export function newMou(all: Mou[], n: number, ref: string, kind: SubjectKind, refId: string, name: string, who: Stamp, replaces?: Mou): { value: Mou } | { error: string } {
  const clean = name.trim().slice(0, 200);
  if (clean === "") return { error: "Give the organisation's name." };
  const mine = mousFor(all, kind, refId, clean);
  if (mine.some((m) => m.status !== "signed" && m.status !== "ended")) return { error: "An MoU with this organisation is already in progress. Finish or remove that one first." };
  if (!replaces && mine.some((m) => m.status === "signed")) return { error: "An MoU with this organisation is in force. Start a new version from it instead." };
  const form: FormData = replaces ? { values: { ...replaces.form.values }, rows: {} } : { values: defaultMouValues(clean), rows: {} };
  return { value: { id: `mou${n}`, ref, kind, refId, name: clean, version: replaces ? replaces.version + 1 : 1, form, status: "draft", needed: 0, signatures: [], made: who, ...(replaces ? { replaces: replaces.id } : {}) } };
}

export function saveMou(m: Mou, sent: unknown): { value: Mou } | { error: string } {
  if (m.status !== "draft") return { error: "This MoU is no longer a draft. Take it back to draft to change it, or start a new version." };
  const r = cleanForm(MOU, m.form, sent);
  return "error" in r ? r : { value: { ...m, form: r.value } };
}

// --- What stops an MoU from being sent for signature ---
export function mouProblems(form: FormData, protocol: FormData): string[] {
  const out = missingOf(MOU, form).map((x) => `Still needed: ${x}`);
  const v = form.values;
  if (isTheirs(v["terms"])) { if ((v["theirRef"] ?? "") === "") out.push("Still needed: their document reference, since it is on their terms."); if ((v["theirSummary"] ?? "") === "") out.push("Still needed: the main points of their terms."); }
  else for (const c of CLAUSES) if ((v[`cl.${c.id}`] ?? "").trim() === "") out.push(`The clause "${c.title}" is empty.`);
  const years = Number(v["years"] ?? "");
  if (v["years"] !== undefined && !(years >= 1 && years <= 10)) out.push("The term must be between 1 and 10 years.");
  if (!protocolReady(protocol)) out.push("The governance protocol does not yet say who may sign. Set it on the Protocol tab.");
  return out;
}
// Our signatures needed: the most any band asks, never more than there are signatories, and at least one.
export const mouSignatures = (protocol: FormData): number => Math.max(1, Math.min(signatoriesOf(protocol).length || 1, Math.max(1, ...bandsOf(protocol).map((b) => b.signatures))));

// --- The steps ---
export function sendMou(m: Mou, protocol: FormData, who: Stamp): { value: Mou } | { error: string } {
  if (m.status !== "draft") return { error: "Only a draft can be sent for signature." };
  const problems = mouProblems(m.form, protocol);
  if (problems.length > 0) return { error: `It cannot be sent yet. ${problems.slice(0, 4).join(" ")}${problems.length > 4 ? ` And ${problems.length - 4} more.` : ""}` };
  return { value: { ...m, status: "signing", needed: mouSignatures(protocol), signatures: [], sent: who } };
}
export function signMou(m: Mou, protocol: FormData, who: Stamp): { value: Mou } | { error: string } {
  if (m.status !== "signing") return { error: "This MoU is not waiting for our signatures." };
  if (!isSignatory(protocol, who.by)) return { error: "Only a signatory named in the governance protocol can sign. Your name is not on that list." };
  if (m.signatures.some((s) => same(s.name, who.by))) return { error: "You have already signed this MoU." };
  const signatures = [...m.signatures, { name: who.by, at: who.at }];
  return { value: { ...m, signatures, ...(signatures.length >= m.needed ? { status: "countersign" as const } : {}) } };
}
/** The other side's signature, recorded by us: who signed for them and on what day. This brings the MoU into force. */
export function countersignMou(m: Mou, names: unknown, on: unknown, who: Stamp): { value: Mou } | { error: string } {
  if (m.status !== "countersign") return { error: "This MoU is not waiting for their signature." };
  const people = typeof names === "string" ? names.trim().slice(0, 300) : "", day = typeof on === "string" ? on : "";
  if (people === "") return { error: "Say who signed for the other organisation." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > who.at.slice(0, 10)) return { error: "Give the day they signed. It cannot be in the future." };
  const ours = m.signatures.map((s) => s.at.slice(0, 10)).sort().pop() ?? day;
  const from = day > ours ? day : ours;
  const years = Math.round(Number(m.form.values["years"] ?? "3")) || 3;
  return { value: { ...m, status: "signed", theirs: { names: people, on: day, recordedBy: who.by }, inForce: from, until: addDaysTo(`${Number(from.slice(0, 4)) + years}${from.slice(4)}`, -1) } };
}
export function reopenMou(m: Mou): { value: Mou } | { error: string } {
  if (m.status !== "signing" && m.status !== "countersign") return { error: "Only an MoU waiting for signatures can be taken back to draft." };
  const { sent: _s, ...rest } = m;
  return { value: { ...rest, status: "draft", needed: 0, signatures: [] } };
}
export function endMou(m: Mou, why: unknown, who: Stamp): { value: Mou } | { error: string } {
  if (m.status !== "signed") return { error: "Only an MoU in force can be ended." };
  const reason = typeof why === "string" ? why.trim().slice(0, 500) : "";
  if (reason === "") return { error: "Say why it is ended, so the reason is on the record." };
  return { value: { ...m, status: "ended", ended: { by: who.by, at: who.at, why: reason } } };
}

// --- Standing today ---
export type MouStanding = "none" | "progress" | "current" | "due" | "expired" | "ended";
export const STANDING_WORDS: Record<MouStanding, string> = { none: "No MoU", progress: "In progress", current: "In force", due: "Due for renewal", expired: "Expired", ended: "Ended" };
export function mouStanding(m: Mou | undefined, today: string): MouStanding {
  if (!m) return "none";
  if (m.status === "ended") return "ended";
  if (m.status !== "signed") return "progress";
  const until = m.until ?? "";
  return today > until ? "expired" : addDaysTo(today, DUE_DAYS) >= until ? "due" : "current";
}
// The MoU that counts for an organisation today: the one in force, else the one in progress, else the latest.
export function mouOf(all: Mou[], kind: SubjectKind, refId: string, name: string): Mou | undefined {
  const mine = mousFor(all, kind, refId, name);
  return mine.find((m) => m.status === "signed") ?? mine.find((m) => m.status !== "ended") ?? mine[mine.length - 1];
}
export const inForce = (m: Mou | undefined, today: string): boolean => ["current", "due"].includes(mouStanding(m, today));

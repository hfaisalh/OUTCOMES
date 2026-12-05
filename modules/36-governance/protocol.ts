/**
 * protocol.ts
 *
 * What it does: the governance protocol of an organisation (DECISIONS 515): who may sign, and how many signatures a decision needs by its amount. A board mandate is released only when it carries them.
 * Who calls it: actions.ts (gov-protocol-save), mandates.ts (how many signatures, and whether a person may sign) and the screens. Depends on: forms.ts, templates.ts. Pure.
 * Data flow: the protocol form and an amount in; the number of signatures needed, and whether a named person is a signatory, out.
 *
 * Rules:
 * - Rule: the bands are read smallest first. An amount takes the first band whose "up to" it does not exceed; a band with no "up to" covers everything larger.
 * - Rule: with no band that fits, two signatures are needed, so an unfinished protocol never lets a decision through on one.
 * - Rule: a band can never ask for more signatures than there are signatories, or nothing could ever be approved: saving such a protocol is refused.
 * - Rule: a person is matched to a signatory by the name on their account, ignoring capitals and extra spaces.
 */

import { cleanForm, type FormData } from "./forms.js";
import { PROTOCOL } from "./templates.js";

export const DEFAULT_SIGNATURES = 2;
const same = (a: string, b: string): boolean => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

export const signatoriesOf = (p: FormData): { name: string; title: string }[] => (p.rows["signatories"] ?? []).map((r) => ({ name: r["name"] ?? "", title: r["title"] ?? "" })).filter((s) => s.name !== "");
export const isSignatory = (p: FormData, name: string): boolean => signatoriesOf(p).some((s) => same(s.name, name));

export interface Band { upTo: number | null; signatures: number; note: string }
export const bandsOf = (p: FormData): Band[] => (p.rows["bands"] ?? []).map((r) => ({ upTo: r["upTo"] ? Number(r["upTo"]) : null, signatures: Math.max(1, Math.round(Number(r["signatures"] ?? "1"))), note: r["note"] ?? "" }))
  .sort((a, b) => (a.upTo ?? Infinity) - (b.upTo ?? Infinity));

export function signaturesNeeded(p: FormData, amount: number): number {
  const band = bandsOf(p).find((b) => b.upTo === null || amount <= b.upTo);
  return band ? band.signatures : DEFAULT_SIGNATURES;
}

export function saveProtocol(was: FormData, sent: unknown): { value: FormData } | { error: string } {
  const r = cleanForm(PROTOCOL, was, sent);
  if ("error" in r) return r;
  const people = signatoriesOf(r.value);
  if (new Set(people.map((s) => s.name.trim().toLowerCase())).size !== people.length) return { error: "A signatory is listed twice." };
  const most = Math.max(0, ...bandsOf(r.value).map((b) => b.signatures));
  if (people.length > 0 && most > people.length) return { error: `A band asks for ${most} signatures, but only ${people.length} ${people.length === 1 ? "person may" : "people may"} sign. Add signatories or lower the number.` };
  if (bandsOf(r.value).filter((b) => b.upTo === null).length > 1) return { error: "Only the last band may have no upper amount." };
  return { value: r.value };
}

// Is the protocol ready to be used: someone may sign, and the amounts are covered.
export const protocolReady = (p: FormData): boolean => signatoriesOf(p).length > 0 && bandsOf(p).length > 0;

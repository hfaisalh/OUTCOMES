/**
 * types.ts
 *
 * What it does: the records Governance keeps for one organisation (DECISIONS 515): its own standing profile, its governance protocol, the due diligence files it holds on others, its memoranda of understanding, its board mandates and its calls for proposal.
 * Who calls it: every file of this module, the saved setup (modules/00-platform/store.ts) and the screens. Depends on: forms.ts and assessment.ts. Types and one empty value only.
 */

import type { Answers } from "./assessment.js";
import type { FormData } from "./forms.js";

export interface Stamp { by: string; at: string }

// The organisation's own standing profile: filled once, confirmed as current, then called wherever it is asked for.
export interface Profile { form: FormData; answers: Answers; confirmed?: Stamp; changed?: Stamp }

// A due diligence file this organisation keeps on another one (a partner, a funder, or any other).
export type SubjectKind = "partner" | "funder" | "other";
export type Decision = "approved" | "conditional" | "declined";
export interface DueFile {
  id: string; kind: SubjectKind; refId: string; name: string; // refId: the partner or funder it is about, "" for another organisation
  form: FormData; answers: Answers;
  decision?: { result: Decision; by: string; at: string; until: string }; // until: the day the file runs out (YYYY-MM-DD)
  opened: Stamp; changed?: Stamp;
}

// A board mandate: one decision to spend, signed as the protocol requires.
export type MandateStatus = "draft" | "signing" | "approved" | "declined";
export interface Signature { name: string; at: string }
export interface Mandate {
  id: string; ref: string; form: FormData; status: MandateStatus;
  needed: number; // signatures needed, fixed when it was sent for signature
  signatures: Signature[]; declined?: { by: string; at: string; why: string };
  made: Stamp; sent?: Stamp; decidedAt?: string;
}

// A call for proposal, drafted from an approved mandate.
export type CallStatus = "draft" | "issued" | "closed";
export interface Call { id: string; ref: string; mandateId: string; form: FormData; status: CallStatus; made: Stamp; issued?: Stamp; closed?: Stamp }

// A memorandum of understanding with another organisation (DECISIONS 516, 517): the relationship, not a project.
export type MouStatus = "draft" | "signing" | "countersign" | "signed" | "ended";
export interface Mou {
  id: string; ref: string; kind: SubjectKind; refId: string; name: string; version: number; replaces?: string; // replaces: the MoU this version takes over from
  form: FormData; status: MouStatus;
  needed: number; signatures: Signature[]; // our side
  theirs?: { names: string; on: string; recordedBy: string }; // the other side's signature, as recorded by us
  inForce?: string; until?: string; // the day it came into force, and its last day (YYYY-MM-DD)
  ended?: { by: string; at: string; why: string };
  made: Stamp; sent?: Stamp;
}

export interface Governance { profile: Profile; protocol: FormData; files: DueFile[]; mandates: Mandate[]; calls: Call[]; mous: Mou[]; counter: number }

export const emptyGovernance = (): Governance => ({ profile: { form: { values: {}, rows: {} }, answers: {} }, protocol: { values: {}, rows: {} }, files: [], mandates: [], calls: [], mous: [], counter: 0 });
// Records saved before MoUs existed have no list of them.
export const withMous = (g: Governance): Governance => (Array.isArray((g as Partial<Governance>).mous) ? g : { ...g, mous: [] });

// What a rule gives back: the new records and a line for the screen, or the reason it is refused.
export type Done = { value: Governance; message: string; openId?: string } | { error: string };

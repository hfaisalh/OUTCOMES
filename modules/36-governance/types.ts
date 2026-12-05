/**
 * types.ts
 *
 * What it does: the records Governance keeps for one organisation (DECISIONS 515): its own standing profile, its governance protocol, the due diligence files it holds on others, its board mandates and its calls for proposal.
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

export interface Governance { profile: Profile; protocol: FormData; files: DueFile[]; mandates: Mandate[]; calls: Call[]; counter: number }

export const emptyGovernance = (): Governance => ({ profile: { form: { values: {}, rows: {} }, answers: {} }, protocol: { values: {}, rows: {} }, files: [], mandates: [], calls: [], counter: 0 });

// What a rule gives back: the new records and a line for the screen, or the reason it is refused.
export type Done = { value: Governance; message: string; openId?: string } | { error: string };

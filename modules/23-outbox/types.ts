/**
 * types.ts
 *
 * What it does: the shapes of the communications outbox (DECISIONS 352): one instruction is one message OUTCOMES asks a mailing system to send to a donor. It holds who, what, when and the words to merge, never the donor's contact details.
 * Who calls it: every file in this module, the server (modules/00-platform/outcomes/outbox.ts), the demo and the Communications page. Depends on: nothing. Pure: types and small constants only.
 * Data flow: static. The outbox is saved with the organisation's setup.
 *
 * Rules:
 * - Rule: an instruction never holds the donor's email or any contact detail. The email column exists in the file and is empty unless the organisation chose to keep donor email (DECISIONS 355), when it is filled from the kept address at download. An organisation that will not share contacts matches the donor ID on its own side.
 * - Rule: the report link holds an unguessable token. The token is kept with the instruction because the link has to be written into the file; only staff who may change settings can read the outbox, and a partner never can.
 */

import type { Protection, ReportAccess } from "../25-report-page/types.js";
import type { SendRule, Sender } from "../26-senders/types.js";
import type { EmailSettings } from "../27-email/types.js";

export type Kind = "report" | "reminder" | "released" | "renewal" | "feedback" | "continue";
export type Status = "queued" | "exported" | "sent" | "failed";

// What each kind is, in plain words, and which starter template it uses when it is not one of a workflow's three slots.
export const KINDS: { id: Kind; label: string; starter: string | null }[] = [
  { id: "report", label: "Progress report", starter: null },
  { id: "reminder", label: "Payment reminder", starter: null },
  { id: "released", label: "Sponsorship released", starter: "sponsorship-released" },
  { id: "renewal", label: "Renewal invitation", starter: "renewal-invitation" },
  { id: "feedback", label: "Feedback request", starter: null },
  { id: "continue", label: "Invitation to continue giving", starter: "invitation-to-continue" },
];
export const kindLabel = (k: Kind): string => KINDS.find((x) => x.id === k)?.label ?? k;
export const STATUSES: { id: Status; label: string }[] = [{ id: "queued", label: "Created" }, { id: "exported", label: "Exported" }, { id: "sent", label: "Sent" }, { id: "failed", label: "Failed" }];

export interface Instruction {
  id: string; // made from the kind, the gift and the round or day, so building twice never makes a second one
  kind: Kind;
  sendDate: string; // YYYY-MM-DD: the day it is due
  donorId: string; // the CRM donor ID
  donorName: string; // the display name only
  email: string; // always empty here: the address is never kept on a message, only filled into a file at download when the organisation keeps donor email
  giftKey: string;
  benefit: string;
  templateId: string;
  templateName: string;
  templateVersion: number;
  subject: string; // already merged
  reportToken: string; // unguessable; the hosted report page (a later step) finds the report by it
  reportLink: string;
  fromProfile: string; // the registered sender, filled by the sending rules (a later step)
  replyToProfile: string;
  status: Status;
  statusAt: string; // ISO time of the last status change
  statusNote: string; // what a person or an uploaded file said about it, "" when nothing
  round?: number; // a repeating report: which round
  flags: Record<string, boolean>; // the conditions that were true when it was built, so a receiving tool can show or hide sections
  mergeValues: Record<string, string>; // the value of every field of the catalogue for this gift, as it was when built
  builtAt: string; // ISO time
  approved?: { by: string; at: string }; // who approved it to leave OUTCOMES, and when (DECISIONS 514). Absent: not approved
  access?: ReportAccess; // how the report page of this message is protected and who opened it (DECISIONS 355). Absent on a message made before the page existed
}

// What a template needs that is the organisation's own: where its report page lives, where a donor can give again, and the name to sign with.
export interface Settings { baseUrl: string; givingUrl: string; organisation: string; protection?: Protection; keepDonorEmail?: boolean }
export interface Outbox { records: Instruction[]; settings: Settings; senders?: Sender[]; rules?: SendRule[]; // the registered senders and the sending rules (DECISIONS 356). Absent on an organisation that has set none
   host?: { codesByEmail: boolean; ready?: boolean; secretFound?: boolean; email?: EmailSettings } } // host: what the server can do today, given to a screen only (never saved)

export const MAX_RECORDS = 5000;
export const emptyOutbox = (): Outbox => ({ records: [], settings: { baseUrl: "", givingUrl: "", organisation: "", protection: "code", keepDonorEmail: false } });

/**
 * types.ts
 *
 * What it does: the shapes of the Proposals module (DECISIONS 414): funders with their price lists (catalogues), and proposals with their lines, versions, payment terms (tranches), payments, price requests (quotes), log and close-out.
 * Who calls it: every file in modules/29-proposals, the server and the screens. Depends on: nothing.
 *
 * Words (DECISIONS 414): a Funder is the organisation that pays for a proposal (a B2B funder or a sister entity). A Partner is the implementing partner on the ground. They are never the same thing.
 */

// --- Funders and their catalogues ---
export interface CatalogueItem { itemId: string; itemName: string; price: number } // a price from the funder's price list, in the funder's currency
export interface Funder {
  id: string; // FND-0001
  name: string;
  currency: string; // the currency the funder's prices and payments are in, e.g. GBP or CAD. Never converted
  catalogue: CatalogueItem[];
  contacts: string[]; // other names payments may come from (a finance office, a director): a payment from any of them is still this funder's
  crmId?: string; // the funder's id in the CRM, once the CRM issues it
  crmCatalogueId?: string; // the ID of the funder's own price list in the CRM. A gift bought on that list is this funder's payment (DECISIONS 505)
}

// --- Proposal lines ---
// Transactional ("once"): delivered and closed (a pump). Non-transactional ("living"): a loop of complete and report that runs while payments come (a sponsored child).
export type LineKind = "once" | "living";
export interface ProposalLine {
  id: string; // L1, L2... never reused
  itemId: string;
  itemName: string;
  kind: LineKind;
  qty: number; // units (once) or beneficiaries (living)
  price: number; // per unit (once) or per beneficiary per month (living), in the proposal currency
  months?: number; // living only: how many months the support runs
  version: number; // the version that added it
  partnerId?: string; // the implementing partner chosen for it
  closed?: { qty: number; version: number; reason: string }; // closed by an amendment at what was released then. Absent: open
}

// --- Versions (the original and each amendment) ---
export type VersionStatus = "draft" | "sent" | "approved" | "declined";
export interface Version { n: number; status: VersionStatus; at: string; by: string; changes: string[]; sentAt?: string; decidedAt?: string; decidedBy?: string; note?: string }

// --- Payment terms and payments ---
// What triggers a tranche: a payment arriving (the usual), the approval of its version (start at once), or a person.
export type Trigger = "payment" | "approval" | "manual";
export interface TrancheRelease { lineId: string; qty: number } // units (once) or months (living)
export interface Tranche {
  id: string; // T1, T2...
  label: string;
  amount: number; // what the funder is expected to pay for it, for reference
  trigger: Trigger;
  milestone: string; // what must happen before it can be asked for, in words. "" when none
  milestoneMet?: { at: string; by: string };
  releases: TrancheRelease[];
  version: number;
  releasedAt?: string;
}
export interface Payment { id: string; date: string; amount: number; currency: string; ref: string; source: "manual" | "upload" | "crm"; giftKey?: string; trancheId?: string; at: string; by: string }

// A funder's payment that arrived from the CRM as a gift and is not counted on a proposal yet (DECISIONS 505). Its id is the gift's line ID.
export interface Arrival { id: string; funderId: string; date: string; amount: number; currency: string; ref: string; payer: string; proposalRef?: string; at: string }

// --- Price requests to partners ---
export interface Quote { lineId: string; partnerId: string; status: "requested" | "quoted" | "declined"; price?: number; currency?: string; note?: string; at: string }

// --- Close-out ---
export type Underspend = "general" | "refund" | "moved" | "none";
export interface CloseOut { actuals: { partnerId: string; cost: number; admin: number; note: string }[]; underspend: Underspend; amount: number; movedTo?: string; note: string; at: string; by: string }

// --- The proposal ---
export interface LogEntry { at: string; by: string; text: string }
export interface Proposal {
  id: string; // P-0001, or the CRM's own proposal id once the CRM issues them
  name: string;
  funderId: string;
  currency: string;
  start: string; // YYYY-MM-DD, "" when not set
  end: string;
  createdAt: string;
  lines: ProposalLine[];
  versions: Version[];
  tranches: Tranche[];
  payments: Payment[];
  quotes: Quote[];
  log: LogEntry[];
  closeOut?: CloseOut;
}

export interface Proposals { funders: Funder[]; records: Proposal[]; counter: number; funderCounter: number; arrivals?: Arrival[] }
export const emptyProposals = (): Proposals => ({ funders: [], records: [], counter: 0, funderCounter: 0 });

export type Done<T> = { value: T } | { error: string };

/**
 * model.ts
 *
 * What it does: the shapes of a partner, its levels and places, and the small helpers the project files share.
 * Who calls it: the rest of the app, through projects.ts, which offers everything here.
 * Depends on: the files it imports. Pure functions: no database, no screen.
 */

import { slugify } from "../02-project-rules/categories.js";

export interface Level {
  id: string;
  name: string;
  parentId: string; // "" means directly under the project
}

export interface BeneficiaryType {
  id: string;
  name: string; // child, teacher, warden
  levelId: string; // the level its beneficiaries belong to, usually the place (the branch)
  groupingIds?: string[]; // levels that group them inside that place (Class, House), each under the level above
  frameworkId: string; // how they are sponsored
}

// What a partner is, how it is doing in the approval, and who to contact. A partner is whoever implements the job of a gift: an institute, a contractor,
// another charity or anything else you add as a type (DECISIONS 69). The code still calls it a Project, from before partners were named.
export type PartnerStatus = "pending" | "active" | "on_hold" | "ended";
export const PARTNER_STATUSES: { id: PartnerStatus; label: string }[] = [{ id: "pending", label: "Pending" }, { id: "active", label: "Active" }, { id: "on_hold", label: "On hold" }, { id: "ended", label: "Ended" }];
// Due diligence is done in a separate tool. Here only its outcome is kept, since a partner may be active only while it is approved.
export type DueDiligenceStatus = "none" | "pending" | "approved" | "expired";
export const DUE_DILIGENCE: { id: DueDiligenceStatus; label: string }[] = [{ id: "none", label: "Not started" }, { id: "pending", label: "Pending" }, { id: "approved", label: "Approved" }, { id: "expired", label: "Expired" }];

export interface PartnerContact {
  name: string;
  position: string;
  phone: string;
  mobile: string;
  email: string;
  handles: string; // what they deal with, such as updates or batches
}

// Rule (DECISIONS 149): what is specific to a partner and a benefit (a gift item): how many it can take at once, and the cost per unit agreed with it. The cost is kept for reference
// only: OUTCOMES does not manage money. Both are optional.
// Rule (DECISIONS 290): the agreement is also kept with a currency, whether the rate is all inclusive (the usual case: the partner's delivery costs are in it) and a note. When it is not all inclusive, the partner may record the additional delivery costs against the benefit (modules/15-partner-costs).
export interface BenefitTerms { capacity?: number; costPerUnit?: number; currency?: string; inclusive?: boolean; note?: string }

// Rule (DECISIONS 151): how money is sent to a partner, from the VerifiAid risk page. Kept only as information here: OUTCOMES does not manage money.
export type FundingMethod = "banking" | "intermediary" | "cash";
export const FUNDING_METHODS: { id: FundingMethod | ""; label: string }[] = [{ id: "", label: "Not set" }, { id: "banking", label: "Regulated banking" }, { id: "intermediary", label: "Through an intermediary" }, { id: "cash", label: "Cash or direct" }];

export interface Project {
  id: string;
  name: string; // the name shown, the working name
  officialName?: string;
  reference?: string; // MWF's partner reference
  type?: string; // from the organisation's own list of partner types
  status?: PartnerStatus; // absent means pending
  parent?: string; // the larger organisation it belongs to, if any
  established?: string; // YYYY-MM-DD
  partnershipStart?: string;
  contacts?: PartnerContact[];
  registrationNumber?: string; // its registration number, for example a charity or NGO number (from the VerifiAid fields, DECISIONS 151)
  legalStatus?: string; // for example Registered charity, NGO, Company
  sectors?: string; // what it works in, for example Education, Health, WASH
  fundingMethod?: FundingMethod; // how money is sent to it. Absent: not set
  fundingNote?: string;
  safeguardingLead?: string; // who handles safeguarding concerns, and how to reach them
  safeguardingContact?: string;
  countries?: string;
  regions?: string;
  itemIds?: string[]; // CRM item ids it can deliver. Empty or absent means any item
  benefitTerms?: Record<string, BenefitTerms>; // for an item it delivers: its own capacity and the agreed cost per unit (DECISIONS 149)
  capacity?: number; // how many jobs it can take at once, set by hand, then adjusted by how it performs
  capacityNote?: string;
  batchSize?: number; // how many work orders make one batch for this partner, 10 when not set (DECISIONS 203)
  reportVia?: string; // how it sends updates (email, WhatsApp, portal)
  reportContact?: string;
  language?: string;
  media?: string; // media capacity: cameras, video, trained staff
  ddReference?: string; // the due diligence record in the other tool
  ddStatus?: DueDiligenceStatus;
  ddReview?: string; // YYYY-MM-DD when the approval must be reviewed
  notes?: string;
  documents?: { title: string; url: string }[];
  custom?: Record<string, string>; // the organisation's own extra fields, by label
  aliases: string[]; // other names the CRM uses for it, matched when a gift names a project (DECISIONS 65)
  levels: Level[];
  types: BeneficiaryType[];
}

export interface Node {
  id: string;
  projectId: string;
  levelId: string;
  parentId: string; // "" means directly under the project
  name: string;
  fields: Record<string, string>; // the node's own profile, such as a branch's location. Free text for now
}

export interface Changed<T> {
  value: T;
  error?: string; // plain English, set when nothing was changed
  warning?: string; // something to look at, though the change was made
}

export const MAX_LEVELS = 8;
export const clean = (s: string): string => s.trim().replace(/\s+/g, " ");
export const uniqueId = (base: string, taken: Set<string>): string => {
  let id = slugify(base) || "item";
  for (let n = 2; taken.has(id); n++) id = `${slugify(base)}-${n}`;
  return id;
};
export const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

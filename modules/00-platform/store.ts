/**
 * store.ts
 *
 * What it does: the storage interface OUTCOMES needs from any database, and an in-memory version for
 * tests and for a demo with no database. The Postgres version is in pg-store.ts.
 * Who calls it: handlers.ts and pickup.ts. The real databases implement it.
 * Depends on: the Module 1c, 2 types.
 *
 * Rule: every call takes the organisation first, and one organisation never reads or changes
 * another's records (DECISIONS 23). The organisation always comes from the signed session, never
 * from the request.
 */

import { MWF_CRM_CONFIG, type FeedConfig } from "../01c-crm-connector/feed.js";
import type { ReviewItem, WorkOrder } from "../01c-crm-connector/work-orders.js";
import type { OutcomeAllocation, Outcome } from "../05-outcomes/outcomes.js";
import type { OutcomeType } from "../05-outcomes/outcome-types.js";
import type { GiftProject, Node, Project } from "../06-projects/projects.js";
import type { Register } from "../07-beneficiaries/beneficiaries.js";
import type { Enrolments } from "../07-beneficiaries/enrolments.js";
import type { Assignments } from "../08-assignment/assignment.js";
import type { Confirmations } from "../11-confirmation/confirmation.js";
import type { Progress } from "../12-progress/progress.js";
import type { Allocations } from "../09-allocation/allocation.js";
import { migrateSetup, type Category, type FrameworkTemplate, type ItemMap, type Setup } from "../02-project-rules/categories.js";
import type { AuditRecord } from "../01f-batch-audit/audit.js";
import type { TriageMark } from "../04-triage/triage.js";
import type { ChangeEntry } from "./change-log.js";
import type { Login } from "./logins.js";
import type { Place } from "../14-locations/locations.js";
import type { PartnerCosts } from "../15-partner-costs/costs.js";

// How this organisation reads its CRM (DECISIONS 30). The token itself is never stored here, only the name of the setting that holds it.
// "demo" is the pretend CRM of Module 1d, for testing with live input before a real CRM is connected.
// "upload" means lines arrive by uploading CRM export files (Module 1e, DECISIONS 42, 43), no live connection.
export type CrmSetting = { kind: "none" } | { kind: "demo" } | { kind: "upload" } | { kind: "shared" } /* an internal organisation reading the shared connection (DECISIONS 502) */ | { kind: "api"; baseUrl: string; tokenEnv: string; reportTokenEnv?: string; tokenSealed?: string; reportTokenSealed?: string }; // the keys are kept locked (tokenSealed, DECISIONS 468) or, the older way, under a named server setting (tokenEnv, "" when unused). Never a readable key

// Everything an organisation sets up in OUTCOMES.
export interface OrgConfig {
  version?: number; // which saved copy this is (DECISIONS 235). Set by the store when read and checked when saved, never kept in the setup itself. Absent: a setup that has never been saved
  categories: Category[];
  itemMap: ItemMap;
  frameworks?: FrameworkTemplate[]; // framework templates (DECISIONS 59). Absent in a setup saved before them
  itemFramework?: Record<string, string>; // an item's own framework, only where it differs from its category
  outcomes?: Outcome[]; // what gifts are allocated to (DECISIONS 61). Kept in the setup for now, to move to their own table when there are many
  outcomeAllocations?: OutcomeAllocation[];
  giftProjects?: GiftProject[]; // the projects donors choose, and the partners that deliver them (DECISIONS 76)
  kindFeatures?: Record<string, unknown>; // the features of each kind a person has changed, by kind id. Absent: the defaults (DECISIONS 146)
  orgName?: string; // the organisation's display name, set when it is made in the platform console (DECISIONS 336)
  orgProfile?: import("../32-org-profile/profile.js").OrgProfile; // the organisation's own details: legal name, country, currency, logo, donor care contact (DECISIONS 452)
  qaMarks?: import("../35-testing/checks.js").Marks; // a sandbox's marks on the testing checklist: which checks work, which have a problem (DECISIONS 510)
  governance?: import("../36-governance/types.js").Governance; // the standing profile, protocol, due diligence files, board mandates and calls for proposal (DECISIONS 515)
  docStore?: import("../37-doc-store/settings.js").DocStoreSettings; // where documents are filed (DECISIONS 520): the kind, the shared drive, the master folder and the NAME of the host setting holding its key. Never the key
  diary?: import("../38-diary/diary.js").Diary; // the updates diary of each project: dated notes and what is waited for (DECISIONS 530)
  reps?: import("../34-reps/reps.js").Rep[]; // the rep register: each rep the gifts name, with a standing (DECISIONS 504)
  orgRelation?: import("../20-platform/org-relations.js").OrgRelation; // Internal (one of our own) or External (stands alone). Absent means External (DECISIONS 501)
  orgKind?: "production" | "stage" | "test"; // Live, Stage or Sandbox (DECISIONS 469, modules/20-platform/org-kinds.ts). Earlier note: a test organisation is marked, so its screens say so and sample data may be loaded only there
  features?: Record<string, boolean>; // the feature switches of this organisation (DECISIONS 332). Absent: each feature's default
  autoRules?: Partial<import("../18-automation/rules.js").AutoRules>; // what the automatic work does and when it reminds (DECISIONS 326). Absent: the defaults
  partnerMessages?: import("../18-automation/messages.js").PartnerMessage[]; // the partners' inboxes
  autoLast?: { at: string; by: string; text: string }; // the last run of the automatic work, for the Rules page
  itemTimelines?: import("../02-project-rules/timeline.js").ItemTimelines; // when an item's journey starts and how long its outcome lives, by item id. Absent: the workflow's default (DECISIONS 314)
  itemUnits?: Record<string, number>; // the units that make one whole beneficiary, by item id. Absent: the workflow's (DECISIONS 188)
  itemKinds?: Record<string, string>; // the kind of benefit chosen for an item, by item id. Absent: the kind is suggested from the name (DECISIONS 143)
  donorMatches?: import("../28-salesforce-import/donor-match.js").DonorMatch[]; // possible same donors in the CRM and Salesforce, and the answers (DECISIONS 403)
  sfChoices?: Record<string, string>; // what each Salesforce benefit became at the last upload (DECISIONS 388)
  itemCatalogue?: { id: string; name: string; feedback?: true }[]; // every item of the CRM's catalogue, feedback or not, kept at each upload (DECISIONS 387)
  itemIcons?: Record<string, string>; // the icon chosen for an item, by item id. Absent: the icon is suggested from the name (DECISIONS 107)
  allocations?: Allocations; // which place each assigned gift fills, or which outcome it created, kept apart from the gifts so a test run can be reset (DECISIONS 175)
  assignments?: Assignments; // which partner each gift was assigned to, kept apart from the gifts so a test run can be reset (DECISIONS 170)
  progress?: Progress; // the steps taken after allocation (phases, review, report, complete, feedback) and the batches closed (DECISIONS 232)
  confirmations?: Confirmations; // the partners' answers to assignments: confirmed or rejected, with who and why (DECISIONS 231)
  enrolments?: Enrolments; // who is enrolled in which cluster, for which benefit (DECISIONS 167)
  allocationSteps?: { id: string; on: boolean }[]; // the order a gift looks for a place in, and which steps are on (DECISIONS 293). Absent: the usual order
  priorityGifts?: string[]; // the gifts marked Priority, as assignment keys: assigned and allocated before the others (DECISIONS 284)
  partnerCosts?: PartnerCosts; // what partners spent beyond their work orders, recorded for reporting only (DECISIONS 280)
  locations?: Place[]; // the checked places in use, picked from the place search (DECISIONS 274), with their position for reports and a map
  beneficiaries?: Register; // the Beneficiary register: persons and households (DECISIONS 163)
  idCounters?: Record<string, number>; // the last number used for each ID prefix, so an ID is never used twice (DECISIONS 105)
  allocationPrefix?: string; // the prefix of allocation IDs, AL by default
  outcomeTypes?: OutcomeType[]; // the kinds of outcome, with their profile fields and how a gift gets its outcome (DECISIONS 103). Absent: the starter types
  partnerTypes?: string[]; // the organisation's own list of partner types (DECISIONS 69)
  partnerFields?: string[]; // the organisation's own extra partner profile fields, by label
  releaseLog?: { commitmentKey: string; outcomeId: string; by: string; at: string; daysOverdue: number }[]; // who approved which release, and when (DECISIONS 74)
  requireRef?: boolean; // place gifts only on beneficiaries that have an ID (DECISIONS 75)
  agreements?: { records: unknown[]; counter: number }; // the agreements library of the partners (DECISIONS 343). Typed in modules/19-agreements
  proposals?: { funders: unknown[]; records: unknown[]; counter: number; funderCounter: number }; // funders, their catalogues and the proposals (DECISIONS 414). Typed in modules/29-proposals
  evidence?: Record<string, Record<string, { state: "in" | "na"; by: string; at: string }>>; // the evidence checklist of each project (DECISIONS 534). Typed in modules/42-evidence
  completions?: Record<string, { actual: number; currency: string; note: string; by: string; at: string }>; // the actual cost of a project, for its completion report, by project id (DECISIONS 532). Typed in modules/41-project-reports
  distributions?: { events: unknown[]; counter: number }; // the distribution record of the projects: events with counts by item and place (DECISIONS 532). Typed in modules/40-distributions
  sourceOrders?: { sources: unknown[]; orders: unknown[]; counter: number; sourceCounter: number; prices: Record<string, number> }; // the organisation's Sources and its Source orders: work paid from its own money (DECISIONS 531). Typed in modules/39-source-orders
  outbox?: { records: unknown[]; settings: { baseUrl: string; givingUrl: string; organisation: string; protection?: string; keepDonorEmail?: boolean } }; // the communications outbox: instructions for a mailing system to send to donors (DECISIONS 352). Typed in modules/23-outbox
  email?: { enabled: boolean; provider?: "graph" | "smtp"; host: string; port: number; secure: boolean; username: string; secretName: string; tenantId?: string; clientId?: string }; // the organisation's mail server for sending from OUTCOMES (DECISIONS 357). Never the password: only the name of the host setting that holds it. Typed in modules/27-email
  donorEmails?: Record<string, string>; // the donors' email addresses by CRM donor ID, kept only while the organisation has "Keep donor email" on (DECISIONS 355). Never returned to a page, never in the change log
  templates?: { records: unknown[]; counter: number }; // the templates for donor reports and feedback requests (DECISIONS 350). Typed in modules/22-templates
  releaseHolds?: { key: string; until: string; by: string; at: string }[]; // gifts a manager chose to keep waiting before a release is asked for again (DECISIONS 339)
  renewalDays?: number; // days a completed plan's beneficiary is kept for its sponsor's renewal, default 60 (DECISIONS 340)
  payRules?: import("../04b-commitments/pay-rules.js").SavedPayRules; // the payment reading numbers this organisation changed (DECISIONS 395)
  graceDays?: number; // days a payment may be unpaid after it was due before the place may be released, default 15 (DECISIONS 74)
  projects?: Project[]; // the projects, each with the structure it defines (DECISIONS 65)
  nodes?: Node[]; // the places in those structures
  privileges?: import("../30-privileges/role-sets.js").SavedPrivileges; // the roles whose privileges the OUTCOMES administrator changed (DECISIONS 428). Kept only in the platform's own place, and it applies to every organisation
  links?: import("../31-super-partners/links.js").Links; // the links between organisations for super partners (DECISIONS 436). Kept only in the platform's own place
  logins?: Login[]; // the test sign-in accounts (DECISIONS 250), with passwords kept only as hashes. Never returned to a page and not part of the change log
  usesFrameworks: boolean;
  feed: FeedConfig;
  crm: CrmSetting;
}

// What the last pick-up did, for staff to see.
export interface RunInfo {
  at: string; // ISO time of this run
  lastSuccessAt: string; // ISO time of the last run that finished without an error, "" if none
  ok: boolean;
  error: string; // plain English, "" when ok
  rows: number;
  created: number;
  rerouted: number;
  unchanged: number;
  skipped: number;
  issues: string[];
  reportedSent: number;
  reported: Record<string, string>; // work order key to the status last sent back to the CRM
}

export interface Store {
  getConfig(org: string): Promise<OrgConfig | null>;
  // Rule (DECISIONS 235): saved only if no one has saved since it was read (config.version), otherwise ConflictError. On success config.version is the new version.
  putConfig(org: string, config: OrgConfig): Promise<void>;
  listWorkOrders(org: string): Promise<WorkOrder[]>;
  saveWorkOrders(org: string, orders: WorkOrder[]): Promise<void>; // add or replace, by key
  deleteWorkOrders(org: string, keys: string[]): Promise<void>; // only used to move work orders to their new key (DECISIONS 46)
  getReview(org: string): Promise<ReviewItem[]>;
  putReview(org: string, items: ReviewItem[]): Promise<void>;
  getRun(org: string): Promise<RunInfo | null>;
  putRun(org: string, run: RunInfo): Promise<void>;
  listAudits(org: string): Promise<AuditRecord[]>; // newest first, at most KEEP_AUDITS
  addAudit(org: string, record: AuditRecord): Promise<void>;
  getTriage(org: string): Promise<Record<string, TriageMark>>; // what a person has reviewed in Needs attention
  putTriage(org: string, marks: Record<string, TriageMark>): Promise<void>;
  addChanges(org: string, entries: ChangeEntry[]): Promise<void>; // the change log (DECISIONS 235): add only, never edited or removed
  redactChanges(org: string, beneficiaryId: string, enrolmentIds: string[]): Promise<void>; // blanks the logged records of an erased beneficiary and their enrolments (DECISIONS 240), keeping that something happened
  listChanges(org: string, limit: number, key?: string): Promise<ChangeEntry[]>; // newest first, optionally only one gift or record
  listOrgs(): Promise<string[]>; // organisations that have a setup, for the scheduled pick-up
  addBackup(org: string, at: string, kind: BackupInfo["kind"], by: string, keep: { auto: number; manual: number }): Promise<BackupInfo | null>; // a copy of everything the organisation holds now (DECISIONS 470); older ones beyond `keep` are removed. null when the organisation has no setup
  listBackups(org: string): Promise<BackupInfo[]>; // newest first, never the contents
  deleteOrg(org: string): Promise<void>; // removes one organisation completely: its setup, gifts, records, audits and change log (DECISIONS 440). Cannot be undone. The caller decides whether it may
  useLaunchId(jti: string, expiresAtSeconds: number, nowSeconds: number): Promise<boolean>; // true the first time only
}

// One backup as a person sees it (DECISIONS 470): when, why, by whom and how big. Never its contents.
export interface BackupInfo { id: string; at: string; kind: "auto" | "manual"; by: string; bytes: number; gifts: number }

// Thrown when a setup was changed by someone else between being read and being saved.
export class ConflictError extends Error {
  constructor() {
    super("Someone else changed this at the same moment. Reload and try again.");
    this.name = "ConflictError";
  }
}

// How many audit records are kept per organisation. Older ones are dropped.
export const KEEP_AUDITS = 100;

export const MWF_FEED: FeedConfig = MWF_CRM_CONFIG;

// A new organisation starts empty, with no CRM, until an administrator sets it up.
// Rule: a saved setup of any age is read through migrateSetup, so an older one (a framework inside each category) is understood.
export const setupOf = (c: OrgConfig): Setup => migrateSetup({ categories: c.categories, itemMap: c.itemMap, ...(c.frameworks ? { frameworks: c.frameworks } : {}), ...(c.itemFramework ? { itemFramework: c.itemFramework } : {}) });

export const defaultConfig = (): OrgConfig => ({ categories: [], itemMap: {}, frameworks: [], itemFramework: {}, usesFrameworks: true, feed: MWF_FEED, crm: { kind: "none" } });

export function memoryStore(): Store {
  const configs = new Map<string, { config: OrgConfig; version: number }>();
  const orders = new Map<string, Map<string, WorkOrder>>(); // org to key to work order
  const reviews = new Map<string, ReviewItem[]>();
  const runs = new Map<string, RunInfo>();
  const audits = new Map<string, AuditRecord[]>();
  const triage = new Map<string, Record<string, TriageMark>>();
  const launchIds = new Map<string, number>();
  const changes = new Map<string, ChangeEntry[]>();
  const backups = new Map<string, BackupInfo[]>(); // a memory store keeps what a person sees of a backup, not a copy to restore
  let backupSeq = 0;
  return {
    async getConfig(org) {
      const held = configs.get(org);
      return held ? { ...structuredClone(held.config), version: held.version } : null;
    },
    async putConfig(org, config) {
      const held = configs.get(org);
      if ((held?.version ?? undefined) !== config.version) throw new ConflictError(); // same rule as the database: the version read must still be current
      const { version: _read, ...body } = structuredClone(config);
      const next = (held?.version ?? 0) + 1;
      configs.set(org, { config: body, version: next });
      config.version = next;
    },
    async listWorkOrders(org) { return [...(orders.get(org)?.values() ?? [])].map((w) => ({ ...w })); },
    async saveWorkOrders(org, list) {
      const m = orders.get(org) ?? new Map<string, WorkOrder>();
      for (const w of list) m.set(w.key, { ...w });
      orders.set(org, m);
    },
    async deleteWorkOrders(org, keys) { for (const k of keys) orders.get(org)?.delete(k); },
    async getReview(org) { return (reviews.get(org) ?? []).map((r) => ({ ...r })); },
    async putReview(org, items) { reviews.set(org, items.map((r) => ({ ...r }))); },
    async getRun(org) { return runs.get(org) ? structuredClone(runs.get(org) as RunInfo) : null; },
    async putRun(org, run) { runs.set(org, structuredClone(run)); },
    async listAudits(org) { return structuredClone(audits.get(org) ?? []); },
    async addAudit(org, record) { audits.set(org, [structuredClone(record), ...(audits.get(org) ?? [])].slice(0, KEEP_AUDITS)); },
    async getTriage(org) { return structuredClone(triage.get(org) ?? {}); },
    async putTriage(org, marks) { triage.set(org, structuredClone(marks)); },
    async addChanges(org, entries) { changes.set(org, [...(changes.get(org) ?? []), ...structuredClone(entries)]); },
    async redactChanges(org, beneficiaryId, enrolmentIds) {
      for (const e of changes.get(org) ?? []) {
        const rec = (e.record ?? {}) as { beneficiaryId?: string };
        if ((e.section === "beneficiaries" && e.key === beneficiaryId) || (e.section === "enrolments" && (enrolmentIds.includes(e.key) || rec.beneficiaryId === beneficiaryId))) e.record = { erased: true };
      }
    },
    async listChanges(org, limit, key) { return structuredClone((changes.get(org) ?? []).filter((e) => key === undefined || e.key === key).reverse().slice(0, limit)); },
    async listOrgs() { return [...configs.keys()]; },
    async addBackup(org, at, kind, by, keep) {
      const config = configs.get(org);
      if (!config) return null;
      const data = JSON.stringify({ config, orders: [...(orders.get(org)?.values() ?? [])] });
      const all = [...(backups.get(org) ?? []), { id: String(++backupSeq), at, kind, by, bytes: data.length, gifts: orders.get(org)?.size ?? 0 }];
      const kept = (["auto", "manual"] as const).flatMap((k) => all.filter((x) => x.kind === k).slice(-keep[k]));
      backups.set(org, kept.sort((a, b) => Number(a.id) - Number(b.id)));
      return structuredClone(all[all.length - 1]!);
    },
    async listBackups(org) { return structuredClone([...(backups.get(org) ?? [])].reverse()); },
    async deleteOrg(org) { for (const m of [configs, orders, reviews, runs, audits, triage, changes, backups]) m.delete(org); },
    async useLaunchId(jti, expiresAt, now) {
      for (const [id, exp] of launchIds) if (exp <= now) launchIds.delete(id); // forget old ones
      if (launchIds.has(jti)) return false;
      launchIds.set(jti, expiresAt);
      return true;
    },
  };
}

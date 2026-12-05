/**
 * api.ts
 *
 * What it does: the page's calls to the OUTCOMES server (modules/00-platform/handlers.ts). Each call
 * returns plain data or throws an Error with a plain English message.
 * Who calls it: main.ts. Depends on: the browser's fetch.
 *
 * Demo mode: when nobody is signed in the server answers 401, fetchMe returns null, and the page
 * stays in demo mode with its invented data.
 */

import type { Step } from "../../modules/09-allocation/order";
import type { PartnerCost } from "../../modules/15-partner-costs/costs";
import type { Place } from "../../modules/14-locations/locations";
import type { GiftProject, Node, Project } from "../../modules/06-projects/projects";
import type { ReviewItem, WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import type { RunInfo } from "../../modules/00-platform/store";
import type { SavedPrivileges } from "../../modules/30-privileges/role-sets";
import type { AttentionItem } from "../../modules/04-triage/triage";
import type { AuditRecord } from "../../modules/01f-batch-audit/audit";
import type { CompactFeed } from "../../modules/01e-crm-export-adapter/compact";
import type { OutcomeAllocation, Outcome } from "../../modules/05-outcomes/outcomes";
import type { OutcomeType } from "../../modules/05-outcomes/outcome-types";
import type { Category, FrameworkTemplate, ItemMap } from "../../modules/02-project-rules/categories";
import type { Register } from "../../modules/07-beneficiaries/beneficiaries";
import type { Enrolments } from "../../modules/07-beneficiaries/enrolments";
import type { Assignments } from "../../modules/08-assignment/assignment";
import type { Confirmations } from "../../modules/11-confirmation/confirmation";
import type { Progress } from "../../modules/12-progress/progress";
import type { Allocations } from "../../modules/09-allocation/allocation";

import type { PartnerSlice } from "../../modules/13-partner-portal/scope";

export interface Me {
  name: string;
  org: string;
  perms: string[];
  expiresAt: number;
  storage: "database" | "memory";
  demo?: boolean; // true when the organisation is connected to the pretend CRM
  upload?: boolean; // true when the organisation takes uploaded CRM export files
  partner?: string; // set when this is a partner's sign-in (DECISIONS 249)
  funder?: string; // set when this is a funder's sign-in (DECISIONS 417)
  funders?: { id: string; name: string }[]; // the funders a staff person may look at the app as (DECISIONS 418)
  partners?: { id: string; name: string }[]; // the partners a person who may change settings can look at the app as (DECISIONS 255)
  platform?: boolean; // true for a platform administrator (DECISIONS 333)
  orgs?: string[]; // the organisations a platform administrator may switch to, or the ones a person belongs to (DECISIONS 473)
  orgLabels?: Record<string, string>; // the names of a person's own organisations
  orgKinds?: Record<string, string>; // the kind of each organisation in the account menu ("test" is a sandbox), DECISIONS 537
  orgMarks?: Record<string, string>; // the mark of each organisation in the account menu that has one (DECISIONS 535)
  photo?: string; // the person's own profile photo
  orgKind?: "production" | "stage" | "test"; // Live, Stage or Sandbox (DECISIONS 469). Earlier note: a test organisation is marked (DECISIONS 336)
  orgName?: string;
  otherSide?: string; // the other view this person can switch to, in words: a super partner's people have the partner's view and their own organisation (DECISIONS 437)
  canReturn?: boolean; // true while a staff person is looking at the app as a partner
  email?: string; // set for a person who signs in with an email and password here (not from the CRM)
  mustChange?: boolean; // the password was set by someone else: it must be changed first (DECISIONS 338)
  privileges?: { platform: SavedPrivileges; org: SavedPrivileges }; // the saved roles, the platform's and this organisation's own, for a person who may change settings (DECISIONS 430)
  logins?: { email: string; name: string; role: string; partnerId?: string; funderId?: string; access?: string; grant?: string[]; deny?: string[]; exAreas?: number;  active?: boolean; lastSignIn?: string; photo?: string; mustChange?: boolean }[]; // the test accounts, for a person who may change settings (DECISIONS 250)
}
export interface ServerConfig {
  categories: Category[];
  itemMap: ItemMap;
  frameworks: FrameworkTemplate[];
  itemCatalogue?: { id: string; name: string; feedback?: true }[]; // the CRM's whole catalogue (DECISIONS 387)
  sfChoices?: Record<string, string>; // what each Salesforce benefit became (DECISIONS 388)
  itemFramework: Record<string, string>;
  crmConnected: boolean;
  crmConnection?: CrmConnectionView; // the direct CRM connection, sent to a platform administrator (DECISIONS 467)
  crmDirect?: boolean; // this organisation reads its CRM directly
  crmShare?: { internal: boolean; exists: boolean }; // for a platform administrator: is this organisation internal, and is a shared connection saved (DECISIONS 502)
}
export interface CrmConnectionView { baseUrl: string; hasRead: boolean; hasReport: boolean; shared?: boolean /* reads the shared connection (DECISIONS 502) */; blocked?: string /* why it is not read yet */ } // whether each key is saved, never the key (DECISIONS 468)
export interface WorkOrdersReply {
  workOrders: WorkOrder[];
  review: ReviewItem[];
  run: RunInfo | null;
}

async function call<T>(path: string, init?: { method: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: init?.method ?? "GET", credentials: "same-origin", headers: init?.body ? { "content-type": "application/json" } : undefined, body: init?.body ? JSON.stringify(init.body) : undefined });
  } catch {
    throw new Error("Could not reach the AMAL Platform server. Check your connection.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? `The server answered with an error (${res.status}).`);
  return data as T;
}

// Who is signed in, or null when nobody is (demo mode) or the server cannot be reached.
// Rule: only a real session counts. The local dev server answers /api/me with a plain page (status 200, no
// permissions), which must not be mistaken for a sign-in, or the page would try to draw with no permissions and freeze.
export async function fetchMe(): Promise<Me | null> {
  try {
    const me = await call<Partial<Me>>("/api/me");
    return Array.isArray(me.perms) && typeof me.name === "string" ? (me as Me) : null;
  } catch {
    return null;
  }
}
// A partner's sign-in gets only its own slice from this same address (DECISIONS 249).
// Place suggestions for the Area field (DECISIONS 274). A failure is an empty list: the person can keep what they typed.
export const searchPlaces = (text: string) => call<{ places: Place[] }>(`/api/outcomes?places=${encodeURIComponent(text)}`).then((r) => r.places).catch(() => [] as Place[]);
export const loadPartner = () => call<PartnerSlice>("/api/outcomes");
// A partner accepts or refuses its own gifts (DECISIONS 254). The answer is the partner's fresh slice with a message.
// The History of one gift or beneficiary of the partner's own, built on the server from its own slice (DECISIONS 354).
export const partnerHistoryRead = (kind: string, id: string) => call<{ history: { events: import("../../modules/24-timeline/types").TimelineEvent[] } }>(`/api/outcomes?history=${encodeURIComponent(`${kind}:${id}`)}`);
export const partnerAnswer = (body: Record<string, unknown>) => call<PartnerSlice & { message?: string }>("/api/outcomes", { method: "POST", body });
// A funder's own screen (DECISIONS 417): its slice, and its answers (approve, decline, its own people). Each answer returns the fresh slice with a message.
export type FunderScreen = import("../../modules/29-proposals/funder-view").FunderSlice & { orgName: string; canApprove: boolean; roles?: { id: string; name: string; what: string }[]; people?: { email: string; name: string; access?: string; active?: boolean; lastSignIn?: string; mustChange?: boolean }[]; message?: string };
export const loadFunder = () => call<FunderScreen>("/api/outcomes");
export const funderAnswer = (body: Record<string, unknown>) => call<FunderScreen>("/api/outcomes", { method: "POST", body });
// Switch between the staff view and a partner's view, for testing (DECISIONS 255). An empty id goes back to staff.
export interface PlatformOrg { linked?: { id: string; name: string }[]; id: string; name: string; kind: "production" | "stage" | "test"; relation?: "internal" | "external" /* DECISIONS 501 */; gifts: number; users: number; partners: number; features: Record<string, boolean>; lastPickup: string; lastRun: string; metrics?: import("../../modules/20-platform/org-metrics").OrgMetrics }
export interface PlatformLogEntry { at: string; by: string; action: string; org: string; note: string }
const platformCall = <T>(body: Record<string, unknown>) => call<T>("/api/owner-login", { method: "POST", body });
export const platformOrgs = () => platformCall<{ orgs: PlatformOrg[] }>({ action: "platform-orgs" });
export const platformLog = () => platformCall<{ log: PlatformLogEntry[] }>({ action: "platform-log" });
export const platformAdmins = () => platformCall<{ admins: { email: string; name: string }[] }>({ action: "platform-admins" });
export const platformPeople = (org: string) => platformCall<{ people: { email: string; name: string; role: string }[] }>({ action: "platform-people", org });
export const platformUpdateOrg = (org: string, name: string, kind: string, makeLive = false, relation?: string) => platformCall<{ orgs: PlatformOrg[] }>({ action: "platform-update-org", org, name, kind, ...(relation ? { relation } : {}), ...(makeLive ? { makeLive: true } : {}) }); // makeLive: the deliberate step that turns a Stage into Live (DECISIONS 469)
export const platformCreateOrg = (body: Record<string, unknown>) => platformCall<{ orgs: PlatformOrg[] }>({ action: "platform-create-org", ...body });
// The Privileges tab (DECISIONS 428): the roles whose privileges were changed, and one change to a role.
export const platformPrivileges = () => platformCall<{ saved: SavedPrivileges }>({ action: "platform-privileges" });
export const platformPrivilegeChange = (body: Record<string, unknown>) => platformCall<{ saved: SavedPrivileges }>({ action: "platform-privilege-change", ...body });
export const orgPrivilegeChange = (body: Record<string, unknown>) => platformCall<{ saved: SavedPrivileges }>({ action: "org-privilege-change", ...body });
// Super partners (DECISIONS 436): the links between organisations, made by the platform administrator.
export interface PlatformLinks { links: import("../../modules/31-super-partners/links").SuperLink[]; orgs: { id: string; name: string; partners: { id: string; name: string }[] }[] }
export const platformLinks = () => platformCall<PlatformLinks>({ action: "platform-links" });
// A funding organisation makes a partner a super partner, an organisation answers a request, and a person switches between their two views (DECISIONS 437).
export const superOrgAction = (body: Record<string, unknown>) => platformCall<{ ok: boolean; message?: string }>(body);
export const switchSide = () => platformCall<{ ok: boolean }>({ action: "switch-side" });
// A test world (DECISIONS 438): made one step at a time, each answer naming the next step.
export const platformWorldStep = (step: string, world?: number) => platformCall<{ world: number; done: string; words: string; next?: string }>({ action: "platform-world-step", step, ...(world ? { world } : {}) });
export const platformLinkChange = (body: Record<string, unknown>) => platformCall<PlatformLinks>(body);
// Deletes a sandbox for good (DECISIONS 440): the short code typed again, and whether the sandboxes that are its super partners go too.
export const platformDeleteOrg = (org: string, confirm: string, linked: boolean) => platformCall<{ orgs: PlatformOrg[]; deleted: string[] }>({ action: "platform-delete-org", org, confirm, linked });
export const platformFeature = (org: string, id: string, on: boolean) => platformCall<{ orgs: PlatformOrg[] }>({ action: "platform-feature", org, id, on });
export const userAction = (body: Record<string, unknown>) => call<{ ok: boolean }>("/api/owner-login", { method: "POST", body });
export const setPhoto = (photo: string) => call<{ ok: boolean }>("/api/owner-login", { method: "POST", body: { action: "photo-set", photo } }); // "" removes it (DECISIONS 535)
export const changePassword = (current: string, next: string) => call<{ ok: boolean }>("/api/owner-login", { method: "POST", body: { action: "password-change", current, next } });
export const switchOrg = (org: string) => call<{ ok: boolean }>("/api/owner-login", { method: "POST", body: { action: "switch-org", org } });
export const viewAs = (partner: string) => call<{ ok: boolean }>("/api/owner-login", { method: "POST", body: { action: "view-as", partner } });
export const viewAsFunder = (funder: string) => call<{ ok: boolean }>("/api/owner-login", { method: "POST", body: { action: "view-as", funder } }); // DECISIONS 418
export const signOut = () => call<{ ok: boolean }>("/api/logout", { method: "POST", body: {} });
export const loadConfig = () => call<ServerConfig>("/api/config");
export const saveConfig = (c: { categories: Category[]; itemMap: ItemMap; frameworks: FrameworkTemplate[]; itemFramework: Record<string, string>; reapply?: boolean }) => call<{ ok: boolean; routed: number; reapplied?: number }>("/api/config", { method: "PUT", body: c });
export const loadWorkOrders = () => call<WorkOrdersReply>("/api/work-orders");
// The direct CRM connection (DECISIONS 467, 468). They share the pick-up's address. A key travels one way only: typed, sent once over https, locked on the server. It is never returned.
// The shared connection (DECISIONS 502): set this organisation to read it, or make this organisation's own connection the shared one.
export const crmUseShared = () => call<{ ok: boolean; connection: CrmConnectionView | null }>("/api/pickup", { method: "POST", body: { action: "crm-connect", shared: true } });
export const crmShare = () => call<{ ok: boolean }>("/api/pickup", { method: "POST", body: { action: "crm-share" } });
export const crmConnect = (c: { baseUrl: string; token: string; reportToken: string; clearReport?: boolean }) => call<{ ok: boolean; movedTo?: boolean; connection: CrmConnectionView | null }>("/api/pickup", { method: "POST", body: { action: "crm-connect", ...c } });
export const crmReread = () => call<{ ok: boolean }>("/api/pickup", { method: "POST", body: { action: "crm-reread" } }); // the next pick-up reads the whole feed (DECISIONS 476)
export const crmCatalogue = () => call<{ ok: boolean; items?: number; feedback?: number; message?: string; notOffered?: boolean; catalogue?: { id: string; name: string; feedback?: true }[] }>("/api/pickup", { method: "POST", body: { action: "crm-catalogue" } }); // read the CRM's items (DECISIONS 481)
export const crmTest = () => call<{ ok: boolean; checks: { name: string; ok: boolean; detail: string }[] }>("/api/pickup", { method: "POST", body: { action: "crm-test" } });
// Backups of everything an organisation holds (DECISIONS 470). They share the pick-up's address. A list never carries a backup's contents.
type Backups = { backups: { id: string; at: string; kind: "auto" | "manual"; by: string; bytes: number; gifts: number }[]; keep: { auto: number; manual: number } };
export const backupList = () => call<Backups>("/api/pickup", { method: "POST", body: { action: "backup-list" } });
export const backupNow = () => call<Backups>("/api/pickup", { method: "POST", body: { action: "backup-now" } });
export const runPickupNow = () => call<{ ok?: boolean; error?: string; created?: number; rerouted?: number; skipped?: string }>("/api/pickup", { method: "POST" });

export const loadAudits = () => call<{ audits: AuditRecord[] }>("/api/audits");
export const importFeed = (feed: CompactFeed, source: string, notes: string[] = [], catalogue: { id: string; name: string; feedback?: true }[] = [], choices: Record<string, string> = {}) => call<{ ok: boolean; error: string; rows: number; created: number; unchanged: number; issues: string[] }>("/api/import", { method: "POST", body: { ...feed, source, notes, ...(catalogue.length ? { catalogue } : {}), ...(Object.keys(choices).length ? { choices } : {}) } });
// Rule (DECISIONS 450): the catalogue can be kept on its own, before any gift, so items can be set up first. No gift is read, made or audited.
export const saveCatalogue = (catalogue: { id: string; name: string; feedback?: true }[]) => call<{ ok?: boolean; error?: string; items?: number; feedback?: number }>("/api/import", { method: "POST", body: { catalogueOnly: true, catalogue } });
export const loadAttention = () => call<{ items: AttentionItem[]; donorMatches?: import("../../modules/28-salesforce-import/donor-match").DonorMatch[] }>("/api/triage");
export const decideAttention = (id: string, action: "review" | "reopen", note = "") => call<{ items: AttentionItem[] }>("/api/triage", { method: "POST", body: { id, action, note } });
export const setCovers = (key: string, covers: number) => call<{ ok: boolean; workOrders: WorkOrder[]; skipped: number; firstError?: string }>("/api/work-orders", { method: "POST", body: { keys: [key], action: "covers", covers } });
export const setParts = (keys: string[], parts: number) => call<{ ok: boolean; workOrders: WorkOrder[]; skipped: number; firstError?: string }>("/api/work-orders", { method: "POST", body: { keys, action: "parts", parts } });
export const setPeriodsApi = (keys: string[], periods: number) => call<{ ok: boolean; workOrders: WorkOrder[]; skipped: number; firstError?: string }>("/api/work-orders", { method: "POST", body: { keys, action: "periods", periods } });
export const setManualApi = (keys: string[], manual: boolean) => call<{ ok: boolean; workOrders: WorkOrder[]; skipped: number; firstError?: string }>("/api/work-orders", { method: "POST", body: { keys, action: "manual", manual } });
export const setLooked = (key: string, looked: string) => call<{ ok: boolean; workOrders: WorkOrder[]; skipped: number; firstError?: string }>("/api/work-orders", { method: "POST", body: { keys: [key], action: "looked", looked } });
export const setExcluded = (keys: string[], action: "exclude" | "restore", reason = "") => call<{ ok: boolean; workOrders: WorkOrder[]; skipped: number; firstError?: string }>("/api/work-orders", { method: "POST", body: { keys, action, reason } });

export interface OutcomesReply {
  outcomes: Outcome[];
  outcomeAllocations: OutcomeAllocation[];
  projects?: Project[];
  giftProjects?: GiftProject[];
  nodes?: Node[];
  graceDays?: number;
  payRules?: import("../../modules/04b-commitments/pay-rules").SavedPayRules;
  renewalDays?: number;
  agreements?: import("../../modules/19-agreements/agreements").Agreements;
  proposals?: import("../../modules/29-proposals/types").Proposals; // funders, catalogues and proposals (DECISIONS 414)
  links?: import("../../modules/00-platform/super-handler").SuperSummary; // this organisation's super partners, and the requests waiting for it (DECISIONS 437)
  incoming?: import("../../modules/31-super-partners/handover").IncomingBatch[]; // what an organisation that funds this one has sent it as its super partner (DECISIONS 436)
  message?: string;
  agreementId?: string;
  templates?: import("../../modules/22-templates/templates").Templates;
  templateNote?: import("../templates/templates-reply").TemplateNote;
  outbox?: import("../../modules/23-outbox/types").Outbox;
  outboxNote?: import("../../modules/23-outbox/request").Note;
  outboxFile?: import("../../modules/23-outbox/file").Exported;
  requireRef?: boolean;
  partnerTypes?: string[];
  partnerFields?: string[];
  outcomeTypes?: OutcomeType[];
  idCounters?: Record<string, number>;
  beneficiaries?: Register;
  locations?: Place[]; // the checked places in use (DECISIONS 274)
  partnerCosts?: PartnerCost[]; // what partners recorded as spent (DECISIONS 280)
  priorityGifts?: string[]; // the gifts marked Priority (DECISIONS 284)
  behind?: Record<string, number>; // days overdue by gift (DECISIONS 339)
  releases?: { key: string; days: number }[];
  releaseHolds?: { key: string; until: string; by: string; at: string }[];
  releaseLog?: { commitmentKey: string; outcomeId: string; by: string; at: string; daysOverdue: number }[];
  allocationSteps?: Step[]; // the order a gift looks for a place in (DECISIONS 293)
  enrolments?: Enrolments;
  assignments?: Assignments;
  confirmations?: Confirmations;
  progress?: Progress;
  allocations?: Allocations;
  itemIcons?: Record<string, string>;
  itemCatalogue?: { id: string; name: string; feedback?: true }[];
  features?: Record<string, boolean>;
  qaMarks?: import("../../modules/35-testing/checks").Marks;
  governance?: import("../../modules/36-governance/types").Governance; // the standing profile, protocol, due diligence files, mandates and calls (DECISIONS 515). Absent when the feature is off or the person may not view the area
  governanceNote?: { message: string; openId?: string };
  docStore?: { settings: import("../../modules/37-doc-store/settings").DocStoreSettings; host: import("../../modules/37-doc-store/settings").DocStoreHost }; // where documents are filed, and whether its key is on the host (DECISIONS 520)
  docStoreNote?: import("../../modules/37-doc-store/settings").StoreTest; // the testing checklist's marks (DECISIONS 510)
  diary?: import("../../modules/38-diary/diary").Diary; // the updates diary of the projects (DECISIONS 530)
  diaryNote?: { message: string };
  sourceOrders?: import("../../modules/39-source-orders/types").SourceOrders; // Sources and Source orders (DECISIONS 531)
  sourceOrderId?: string;
  distributions?: import("../../modules/40-distributions/distributions").Distributions; // the distribution record of the projects (DECISIONS 532)
  distributionNote?: { message: string };
  completions?: import("../../modules/41-project-reports/completion-report").Completions; // the actual cost of each project, for its completion report (DECISIONS 532)
  completionNote?: { message: string };
  evidence?: import("../../modules/42-evidence/evidence").Evidence; // the evidence checklist of each project (DECISIONS 534)
  projectFile?: { link: string; name: string }; // a piece of evidence just filed in a project's folder (DECISIONS 533)
  reps?: import("../../modules/34-reps/reps").Rep[]; // the rep register (DECISIONS 504)
  orgProfile?: import("../../modules/32-org-profile/profile").OrgProfile; // the organisation's own details (DECISIONS 452)
  orgName?: string; // its name, after a change on the Profile card
  autoRules?: Partial<import("../../modules/18-automation/rules").AutoRules>;
  autoLast?: { at: string; by: string; text: string };
  itemTimelines?: import("../../modules/02-project-rules/timeline").ItemTimelines;
  itemUnits?: Record<string, number>;
  itemKinds?: Record<string, string>;
  kindFeatures?: Record<string, unknown>;
  warning?: string;
  keptOpened?: import("../../modules/07-beneficiaries/kept").KeptRecord; // a removed record, given for one look after its opening was logged (DECISIONS 508)
  allocated?: number;
  removed?: number;
  kept?: number;
  released?: number;
  unallocated?: { commitmentKey: string; why: string }[];
}
export const loadOutcomes = () => call<OutcomesReply>("/api/outcomes");
export const changeOutcomes = (body: Record<string, unknown>) => call<OutcomesReply>("/api/outcomes", { method: "POST", body });

/**
 * live.ts
 *
 * What it does: the shell's link to the data: which features and permissions apply, the demo feed, loading everything from the server (live mode), saving the setup, signing in as a partner or as staff, and putting an item in a category.
 * Who calls it: app/main.ts, the draw files, the event files and the outcome change (app/outcomes/outcome-change.ts).
 * Depends on: app/state.ts, app/shared/api.ts and the pure rules in modules/ (connector, project rules, projects).
 */

import type { AuditRecord } from "../../modules/01f-batch-audit/audit";
import { MWF_CRM_CONFIG, readFeed } from "../../modules/01c-crm-connector/feed";
import { autoCreateProjects } from "../../modules/06-projects/projects";
import { markCustomAmounts } from "../../modules/04b-commitments/parts";
import { planWorkOrders } from "../../modules/01c-crm-connector/work-orders";
import { assignItem, frameworkByItem, type Setup } from "../../modules/02-project-rules/categories";
import { type AttentionItem } from "../../modules/04-triage/triage";
import { loadOutcomes, loadAttention, loadAudits, loadConfig, loadPartner, loadWorkOrders, runPickupNow, saveConfig, type Me, loadFunder } from "../shared/api";
import { DEMO_ROLES } from "../demo-data";
import { featureOn as featureOnIn } from "../../modules/20-platform/features";
import { state } from "../state";
import { PERMISSIONS } from "../menu";
import { draw } from "../draw/draw";

// --- Features and permissions ---
// Rule (DECISIONS 332): a feature is on unless this organisation has switched it off. Before the server has answered (and in the demo) each feature has its default.
// Rule (DECISIONS 510): "sandbox" is not a switch anyone sets. It is on only in a sandbox, where the Testing checklist lives.
export const featureOn = (id: string): boolean => (id === "sandbox" ? state.me?.orgKind === "test" : featureOnIn(state.features, id));
export const permissions = () => (state.me ? state.me.perms : DEMO_ROLES.find((r) => r.id === state.roleId)?.permissions ?? []);

// --- The demo feed ---
// Run the CRM feed through the connector and bring the work orders up to date.
// Custom amount gifts (DECISIONS 129): in the demo they are marked too. The server does the same on a pick-up and when the list is read.
export function deriveDemoParts(): void {
  const changed = new Map(markCustomAmounts(state.workOrders).map((w) => [w.key, w]));
  if (changed.size > 0) state.workOrders = state.workOrders.map((w) => changed.get(w.key) ?? w);
}

export function refresh(): void {
  const lines = readFeed(state.feedRows, MWF_CRM_CONFIG).lines;
  const plan = planWorkOrders(lines, state.workOrders, { categoryByItem: state.itemCategories, frameworkByItem: frameworkByItem(setupNow()), usesFrameworks: true, feedIsComplete: true });
  const rerouted = new Map(plan.rerouted.map((w) => [w.key, w]));
  state.workOrders = [...state.workOrders.map((w) => rerouted.get(w.key) ?? w), ...plan.created];
  deriveDemoParts();
  state.giftProjects = autoCreateProjects(state.giftProjects, state.workOrders).projects; // a gift that carries a project creates it (DECISIONS 155)
  state.review = plan.review;
  state.message = `Refreshed from the CRM: ${plan.created.length} new, ${plan.rerouted.length} routed, ${plan.review.length} to review.`;
}

// --- Live mode and saving the setup ---
// ---- Live mode: signed in from the CRM, data comes from the server ----

// Rule: in live mode the items to sort come from the work orders the server holds, not from a sample feed.
export async function reloadLive(): Promise<void> {
  try {
    const r = await loadWorkOrders();
    state.workOrders = r.workOrders;
    state.review = r.review;
    state.run = r.run;
    const attention: Awaited<ReturnType<typeof loadAttention>> = await loadAttention().catch(() => ({ items: [] as AttentionItem[] }));
    state.attention = attention.items;
    state.donorMatches = attention.donorMatches ?? [];
    await loadOutcomes().then((o) => { state.outcomes = o.outcomes; state.outcomeAllocations = o.outcomeAllocations; state.projects = o.projects ?? []; state.giftProjects = o.giftProjects ?? []; state.nodes = o.nodes ?? []; state.graceDays = o.graceDays ?? 15; state.payRules = o.payRules ?? {}; state.renewalDays = o.renewalDays ?? 60; state.agreements = o.agreements ?? state.agreements; state.proposals = o.proposals ?? state.proposals; state.incoming = o.incoming ?? []; state.superLinks = o.links ?? { partners: [], requests: [] }; state.templates = o.templates ?? state.templates; state.outbox = o.outbox ?? state.outbox; state.behind = o.behind ?? {}; state.releases = o.releases ?? []; state.releaseHolds = o.releaseHolds ?? []; state.releaseLog = o.releaseLog ?? []; state.requireRef = o.requireRef === true; state.partnerTypes = o.partnerTypes ?? []; state.partnerFields = o.partnerFields ?? []; state.outcomeTypes = o.outcomeTypes ?? state.outcomeTypes; state.idCounters = o.idCounters ?? state.idCounters; state.beneficiaries = o.beneficiaries ?? state.beneficiaries; state.locations = o.locations ?? state.locations; state.partnerCosts = o.partnerCosts ?? state.partnerCosts; state.priorityGifts = o.priorityGifts ?? state.priorityGifts; state.allocationSteps = o.allocationSteps ?? state.allocationSteps; state.itemUnits = o.itemUnits ?? state.itemUnits; state.itemTimelines = o.itemTimelines ?? state.itemTimelines; state.autoRules = o.autoRules ?? state.autoRules; state.features = o.features ?? state.features; state.orgProfile = o.orgProfile ?? {}; state.reps = o.reps ?? []; state.qaMarks = o.qaMarks ?? {}; state.governance = o.governance ?? null; state.docStore = o.docStore ?? null; state.diary = o.diary ?? null; state.sourceOrders = o.sourceOrders ?? null; state.distributions = o.distributions ?? null; state.completions = o.completions ?? {}; state.evidence = o.evidence ?? {}; /* the diary, Source orders and distributions come with the first read too, so their tabs are there before any change (DECISIONS 530 to 532) */ state.autoLast = o.autoLast ?? state.autoLast; state.enrolments = o.enrolments ?? state.enrolments; state.assignments = o.assignments ?? state.assignments; state.allocations = o.allocations ?? state.allocations; state.itemIcons = o.itemIcons ?? state.itemIcons; state.itemKinds = o.itemKinds ?? state.itemKinds; state.kindFeatures = o.kindFeatures ?? state.kindFeatures;
      // Rule (DECISIONS 258): the answers and the steps taken are read when the page loads too, so a partner's answer is on the Confirmation list without anyone pressing anything first.
      state.confirmations = o.confirmations ?? state.confirmations; state.progress = o.progress ?? state.progress; }).catch(() => undefined);
    state.audits = (await loadAudits().catch(() => ({ audits: [] as AuditRecord[] }))).audits;
    state.message = "";
  } catch (e) {
    state.message = e instanceof Error ? e.message : "Could not load.";
  }
}

// The setup as one value, for the pure functions.
export const setupNow = (): Setup => ({ categories: state.categories, itemMap: state.itemCategories, frameworks: state.frameworks, itemFramework: state.itemFramework });

// Save the setup after any change, then reload so newly routed work orders show.
async function persistAndReload(): Promise<void> {
  if (!state.live()) return;
  try {
    const r = await saveConfig({ categories: state.categories, itemMap: state.itemCategories, frameworks: state.frameworks, itemFramework: state.itemFramework });
    await reloadLive();
    state.message = r.routed > 0 ? `Saved. ${r.routed} work order${r.routed === 1 ? "" : "s"} routed.` : "Saved.";
  } catch (e) {
    state.message = e instanceof Error ? e.message : "Could not save.";
  }
  draw();
}
export const changed = (): void => void persistAndReload();
// After any change to the setup. Live: save it (and reload work orders). Demo: re-run the sample feed when asked to.
export function afterConfig(rerun = true): void {
  if (state.live()) return changed();
  if (rerun) refresh();
}

// A partner's sign-in never loads staff data: it gets its own slice and its own home screen (DECISIONS 249).
export async function enterPartner(me: Me): Promise<void> {
  state.me = me;
  try { state.partnerSlice = await loadPartner(); state.gate = "partner"; } catch { state.gate = "signin"; state.ownerNote = "Your partner account could not be loaded. Try signing in again."; }
  draw();
}

// Rule (DECISIONS 417): a funder's sign-in opens the funder's own screen, never the staff app.
export async function enterFunder(me: Me): Promise<void> {
  state.me = me;
  try { state.funderScreen = await loadFunder(); state.gate = "funder"; } catch { state.gate = "signin"; state.ownerNote = "Your funder account could not be loaded. Try signing in again."; }
  draw();
}

export async function enterLive(me: Me): Promise<void> {
  state.me = me;
  state.workOrders = [];
  state.review = [];
  try {
    const c = await loadConfig();
    // A new organisation has no categories yet: start from the MWF starter list and save it, staff then edit it.
    if (c.categories.length === 0 && permissions().includes(PERMISSIONS.mapFrameworks)) await saveConfig({ categories: state.categories, itemMap: {}, frameworks: state.frameworks, itemFramework: {} });
    else {
      state.categories = c.categories;
      state.frameworks = c.frameworks ?? [];
      state.itemFramework = c.itemFramework ?? {};
    }
    state.itemCategories = c.itemMap;
    state.itemCatalogue = c.itemCatalogue ?? [];
    state.sfChoices = c.sfChoices ?? {};
    state.crmConnection = c.crmConnection;
    state.crmShare = c.crmShare;
    state.crmDirect = c.crmDirect === true;
  } catch (e) {
    state.message = e instanceof Error ? e.message : "Could not load.";
  }
  await reloadLive();
  draw();
  if (me.demo) startDemoRefresh();
}

// With the pretend CRM, new gifts arrive all the time, so the page picks them up by itself every minute.
// Rule: it only redraws on the work orders and dashboard pages, so it never interrupts dragging on the categories page.
let demoTimer: ReturnType<typeof setInterval> | undefined;
function startDemoRefresh(): void {
  if (demoTimer) return;
  demoTimer = setInterval(() => {
    if (state.page !== "work-orders" && state.page !== "dashboard") return;
    void runPickupNow().then(reloadLive).then(draw).catch(() => undefined);
  }, 60_000);
}

// --- Sorting an item into a category ---
// Put an item in a category (or back to unsorted with ""). Unrouted work orders for it are routed now.
// Rule: work orders that already have a category keep it, so work in progress never moves by accident.
export function sortItem(itemId: string, categoryId: string): void {
  const keep = state.workOrders.filter((w) => w.itemId === itemId && w.status !== "unrouted" && w.categoryId !== categoryId).length;
  state.itemCategories = assignItem(state.itemCategories, state.categories, itemId, categoryId);
  if (state.live()) return changed();
  refresh();
  if (keep > 0) state.message += ` ${keep} existing work order${keep === 1 ? "" : "s"} for this item keep${keep === 1 ? "s" : ""} the category they already had.`;
}

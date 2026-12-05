/**
 * view.ts
 *
 * What it does: builds the View: the one object every page is drawn from, made of the shell state, the flagged items and the permissions of the person.
 * Who calls it: app/main.ts (the shell), the draw files, the demo changes and the event files.
 * Depends on: app/state.ts, app/session/live.ts (setupNow, permissions) and the pure rules in modules/.
 */

import { MWF_CRM_CONFIG, readFeed } from "../../modules/01c-crm-connector/feed";
import { resolveFrameworkId, suggestAll } from "../../modules/02-project-rules/categories";
import { buildAttention } from "../../modules/04-triage/triage";
import { featureOn } from "../../modules/20-platform/features";
import { waitingCount } from "../../modules/23-outbox/waiting";
import { PERMISSIONS } from "../menu";
import { suggestWorkflowFor } from "../../modules/02-project-rules/workflows";
import { suggestItemFrameworks } from "../demo-data";
import { type View } from "../shared/pages";
import { canSeeCosts } from "../../modules/30-privileges/costs";
import { itemsToSetUp } from "../../modules/01e-crm-export-adapter/catalogue-list";
import { state } from "../state";
import { permissions, setupNow } from "./live";

export function view(): View {
  const items = new Map<string, { id: string; name: string; count: number }>();
  if (state.live()) for (const w of state.workOrders) items.set(w.itemId, { id: w.itemId, name: w.itemName, count: (items.get(w.itemId)?.count ?? 0) + 1 });
  else for (const l of readFeed(state.feedRows, MWF_CRM_CONFIG).lines.filter((x) => x.needsFeedback)) items.set(l.itemId, { id: l.itemId, name: l.itemName, count: (items.get(l.itemId)?.count ?? 0) + 1 });
  // Rule (DECISIONS 450): items the catalogue marks for feedback are listed too, with no gifts yet, so they can be set up before the first gift.
  const flaggedItems = [...items.values(), ...itemsToSetUp(state.itemCatalogue, new Set(items.keys()))];
  return {
    outbox: state.outbox, obxUi: state.obxUi, timelineUi: state.timelineUi, winTabs: state.winTabs, templates: state.templates, tplUi: state.tplUi, agreements: state.agreements, proposals: state.proposals, orgName: state.me?.orgName ?? "", agrEdit: state.agrEdit, agrBase: state.agrBase, ...(state.agrDraft ? { agrDraft: state.agrDraft } : {}), agrError: state.agrError, canSendAgreements: !state.live() || (state.me?.perms ?? []).includes(PERMISSIONS.approveRelease),
    flowWidth: state.flowWidth, renewalDays: state.renewalDays, behind: state.behind, releases: state.releases, releaseHolds: state.releaseHolds, releaseLog: state.releaseLog, canDecideReleases: !state.live() || (state.me?.perms ?? []).includes(PERMISSIONS.approveRelease),
    locations: state.locations, allocationSteps: state.allocationSteps, priorityGifts: state.priorityGifts, partnerCosts: state.partnerCosts, workOrders: state.workOrders, review: state.review, itemCategories: state.itemCategories, flaggedItems, filter: state.filter, criteria: state.criteria, scopeCriteria: state.scopeCriteria, selected: state.selected, openAttn: state.openAttn, orderTypes: state.orderTypes, flowBy: state.flowBy, attnTab: state.attnTab, donorTab: state.donorTab, outcomes: state.outcomes, beneficiaries: state.beneficiaries, enrolments: state.enrolments, assignments: state.assignments, confirmations: state.confirmations, progress: state.progress, prgFilter: state.prgFilter, assignFilter: state.assignFilter, pageTab: state.pageTab, allocations: state.allocations, allocFilter: state.allocFilter, cnfFilter: state.cnfFilter, pjFilter: state.pjFilter, registerFilter: state.registerFilter, giftSort: state.giftSort, giftColFilters: state.giftColFilters, giftKeys: state.giftKeys, giftFiltOpen: state.giftFiltOpen, giftHidden: state.giftHidden, giftColsOpen: state.giftColsOpen, registerSort: state.registerSort, outcomeRecFilter: state.outcomeRecFilter, outcomeRecSort: state.outcomeRecSort, outcomeAllocations: state.outcomeAllocations, projects: state.projects, giftProjects: state.giftProjects, benFilter: state.benFilter, nodes: state.nodes, graceDays: state.graceDays, payRules: state.payRules, requireRef: state.requireRef, openProject: state.openProject, today: new Date().toISOString().slice(0, 10), message: state.message, config: MWF_CRM_CONFIG,
    categories: state.categories, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes, itemIcons: state.itemIcons, itemKinds: state.itemKinds, kindFeatures: state.kindFeatures, kindSel: state.kindSel, itemUnits: state.itemUnits, itemTimelines: state.itemTimelines, features: state.features, orgProfile: state.orgProfile, reps: state.reps, qaMarks: state.qaMarks, governance: state.governance, docStore: state.docStore, diary: state.diary, sourceOrders: state.sourceOrders, distributions: state.distributions, autoRules: state.autoRules, ...(state.autoLast ? { autoLast: state.autoLast } : {}), workflowSel: state.workflowSel, workflowSuggestions: Object.fromEntries(flaggedItems.filter((i) => resolveFrameworkId(setupNow(), i.id) === "").map((i) => [i.id, suggestWorkflowFor(i.name, state.frameworks.map((f) => f.id))]).filter(([, w]) => w !== "")), itemFramework: state.itemFramework, itemFrameworkSuggestions: suggestItemFrameworks(flaggedItems, setupNow()), suggestions: suggestAll(flaggedItems, state.itemCategories, state.categories), selectedItem: state.selectedItem,
    pendingFiles: state.pendingFiles.map((f) => f.name), loadNote: state.loadNote, loading: state.loading, ownerNote: state.ownerNote, incoming: state.incoming, incomingNote: state.incomingNote, superLinks: state.superLinks, ...(state.me?.logins ? { logins: state.me.logins } : {}), ...(state.me?.privileges ? { privileges: state.me.privileges } : {}), donorMatches: state.donorMatches, attention: state.live() ? state.attention : buildAttention({ payRules: state.payRules, today: new Date().toISOString().slice(0, 10), workOrders: state.workOrders, review: state.review, notes: [], marks: {}, waiting: featureOn(state.features, "outbox") ? waitingCount(state.outbox, new Date().toISOString().slice(0, 10)) : 0 }), audits: state.audits, upload: state.me?.upload === true, live: state.live(), canPickup: permissions().includes(PERMISSIONS.settings), canDashboard: permissions().includes(PERMISSIONS.dashboards), canCosts: !state.live() || canSeeCosts(permissions()), testOrg: !state.live() || state.me?.orgKind === "test", run: state.run,
  };
}

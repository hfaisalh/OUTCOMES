/**
 * page-body.ts
 *
 * What it does: picks the page to draw for the page the person is on.
 * Who calls it: app/draw/draw.ts.
 * Depends on: every page file under app/.
 */

import { testingPage, testingUi } from "../testing/testing-page";
import { docStorePage } from "../setup/doc-store-card";
import { govUi } from "../governance/governance-state";
import { callsPage, filesPage, mandatesPage } from "../governance/lists-page";
import { mousPage } from "../governance/mous-page";
import { relationsPage } from "../governance/relations-page";
import { profilePage, protocolPage } from "../governance/profile-page";
import { crmConnectionCard } from "../setup/crm-connection-card";
import { crmConnectionUi } from "../session/crm-connection";
import { incomingCard } from "../super/incoming-card";
import { giftsPage } from "../gifts/gifts-page";
import { partnersPage } from "../partners/partners-page";
import { proposalsPage } from "../proposals/proposals-page";
import { projectsPage } from "../projects/projects-page";
import { beneficiariesPage } from "../beneficiaries/beneficiaries-page";
import { registerPage } from "../beneficiaries/register-page";
import { outcomeRecordsPage } from "../beneficiaries/outcome-records-page";
import { progressPage } from "../allocation/progress-page";
import { confirmationPage } from "../allocation/confirmation-page";
import { assignmentPage } from "../allocation/assignment-page";
import { allocatePage } from "../allocation/allocate-page";
import { dataFeedPage, dataFilesPage } from "../setup/data-page";
import { salesforceCard } from "../setup/salesforce-card";
import { sfView } from "../session/salesforce";
import { featureOn } from "../../modules/20-platform/features";
import { benefitsPage } from "../setup/benefits-page";
import { workflowsPage } from "../setup/workflows-page";
import { rulesPage } from "../setup/rules-page";
import { areasCard } from "../dashboard/areas-page";
import { costsCard } from "../dashboard/costs-card";
import { dashboardPage } from "../dashboard/dashboard-page";
import { trendsView } from "../dashboard/trends-session";
import { areasView } from "../dashboard/areas-session";
import { usersPage } from "../users/users-page";
import { usersUi } from "../users/users-events";
import { templatesPage } from "../templates/templates-page";
import "../templates/templates-events";
import { communicationsPage } from "../communications/communications-page";
import "../communications/communications-events";
import "../communications/communications-senders-events";
import { attentionPage } from "../setup/attention-page";
import { auditPage } from "../setup/audit-page";
import { categoriesPage } from "../setup/categories-page";
import { settingsPage } from "../setup/organisation-page";
import { type View } from "../shared/pages";
import { homePage } from "../home/home-page";
import { state } from "../state";
import { readOnlyDashboard } from "../dashboard/dashboard-readonly";
import { permissions } from "../session/live";
import { MENU, PERMISSIONS } from "../menu";
import { areaName, levelOf } from "../../modules/30-privileges/areas";
import { mapping } from "./mapping";

// Rule (DECISIONS 435): a page of an area the person may view but not edit says so at the top, so a refused change is no surprise. Its buttons are still shown; the server refuses them.
function viewOnlyNote(): string {
  const area = MENU.find((m) => m.id === state.page)?.area;
  if (!area || levelOf(permissions(), area) !== "view") return "";
  return `<div class="note viewonly" role="note"><b>View only.</b> Your role lets you see ${areaName(area)} and not change it. Ask your administrator if you need to.</div>`;
}

export function pageBody(v: View, menuCount: number): string {
  return viewOnlyNote() + pageOf(v, menuCount);
}

function pageOf(v: View, menuCount: number): string {
  return menuCount === 0
    ? `<h1>No access</h1><p class="sub">Your CRM role has no Amal Platform permission. In the live product you would not have been shown the Amal Platform button.</p>`
    : state.page === "home" ? homePage(v, state.home)
    : state.page === "testing" ? testingPage(v, testingUi)
    : state.page === "gov-profile" ? profilePage(v, govUi, state.me?.orgKind === "test") : state.page === "gov-relations" ? relationsPage(v, govUi) : state.page === "gov-mous" ? mousPage(v, govUi) : state.page === "gov-protocol" ? protocolPage(v, govUi) : state.page === "gov-files" ? filesPage(v, govUi) : state.page === "gov-mandates" ? mandatesPage(v, govUi) : state.page === "gov-calls" ? callsPage(v, govUi)
    : state.page === "users" ? usersPage(v, usersUi, state.me?.email ?? "")
    : state.page === "templates" ? templatesPage(v, state.tplUi)
    : state.page === "communications" ? communicationsPage(v, state.obxUi)
    : state.page === "work-orders" ? incomingCard(v.incoming ?? [], v.incomingNote ?? "", v.superLinks?.requests ?? []) + giftsPage(v)
    : state.page === "data-feed" ? dataFeedPage(v) + (state.live() ? crmConnectionCard(crmConnectionUi()) : "")
    : state.page === "data-store" ? docStorePage(v)
    : state.page === "data-files" ? dataFilesPage(v) + (state.live() && featureOn(state.features, "salesforceImport") ? salesforceCard(sfView()) : "")
    : state.page === "workflows" ? workflowsPage(v)
    : state.page === "rules" ? rulesPage(v)
    : state.page === "benefits" ? benefitsPage(v)
    : state.page === "attention" ? attentionPage(v)
    : state.page === "proposals" ? proposalsPage(v)
    : state.page === "projects" ? projectsPage(v)
    : state.page === "partners" ? partnersPage(v)
    : state.page === "beneficiaries" ? registerPage(v)
    : state.page === "outcome-records" ? outcomeRecordsPage(v)
    : state.page === "assignment" ? assignmentPage(v)
    : state.page === "allocate" ? allocatePage(v)
    : state.page === "confirmation" ? confirmationPage(v)
    : state.page === "progress" ? progressPage(v)
    : state.page === "outcome-list" ? beneficiariesPage(v)
    : state.page === "audit" ? auditPage(v)
    // Rule (DECISIONS 379): a dashboard-only person sees the figures, with no way into pages they may not open.
    : state.page === "dashboard" && !permissions().includes(PERMISSIONS.viewWorkOrders) ? readOnlyDashboard(dashboardPage(v, trendsView, { places: areasCard(v, areasView), costs: costsCard(v) }))
    : state.page === "dashboard" ? dashboardPage(v, trendsView, { places: areasCard(v, areasView), costs: costsCard(v) })
    : state.page === "categories" ? categoriesPage(v)
    : state.page === "sources" ? mapping.html()
    : settingsPage(v);
}

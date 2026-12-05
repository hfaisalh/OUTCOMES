/**
 * menu.ts
 *
 * What it does: the list of menu items in the OUTCOMES shell, and which of them a signed-in person
 * may see. Each item needs one permission, and the permissions come from the person's CRM role
 * (DECISIONS 32). The shell shows only what the permissions allow.
 * Who calls it: main.ts (the menu) and the tests.
 * Depends on: nothing (pure functions, no screen).
 *
 * Rule: no permission, no menu item. A person with no OUTCOMES permission at all sees no menu, and
 * in the live product would not have been shown the OUTCOMES button in the CRM in the first place.
 */

// The permission names OUTCOMES registers in the CRM's Roles and Permissions page (DECISIONS 32).
import { canArea, type AreaId } from "../modules/30-privileges/areas.js";

export const PERMISSIONS = {
  access: "outcomes.access", // may open OUTCOMES at all
  viewWorkOrders: "outcomes.view_work_orders",
  mapFrameworks: "outcomes.map_frameworks",
  dashboards: "outcomes.dashboards",
  seeCosts: "outcomes.see_costs", // sees partner costs and rates (DECISIONS 457, modules/30-privileges/costs.ts)
  otherSources: "outcomes.other_sources",
  settings: "outcomes.settings",
  approveRelease: "outcomes.approve_release", // a manager may approve releasing a sponsor's place after a missed payment (DECISIONS 74), and approve an agreement for MWF (DECISIONS 343)
} as const;

export type PageId = "home" | "proposals" | "users" | "workflows" | "benefits" | "templates" | "communications" | "data-feed" | "data-store" | "data-files" | "work-orders" | "attention" | "projects" | "partners" | "beneficiaries" | "outcome-records" | "outcome-list" | "assignment" | "confirmation" | "allocate" | "progress" | "audit" | "categories" | "dashboard" | "sources" | "settings" | "rules" | "testing" | "gov-profile" | "gov-relations" | "gov-mous" | "gov-files" | "gov-protocol" | "gov-mandates" | "gov-calls";

// Rule: the pages a link or a reload may open. Anything else (a mistyped or old address) is ignored and the usual first page is used.
export const PAGE_IDS: readonly PageId[] = ["home", "proposals", "users", "workflows", "benefits", "templates", "communications", "data-feed", "data-store", "data-files", "work-orders", "attention", "projects", "partners", "beneficiaries", "outcome-records", "outcome-list", "assignment", "confirmation", "allocate", "progress", "audit", "categories", "dashboard", "sources", "settings", "rules", "testing", "gov-profile", "gov-relations", "gov-mous", "gov-files", "gov-protocol", "gov-mandates", "gov-calls"];
export const isPageId = (x: string): x is PageId => (PAGE_IDS as readonly string[]).includes(x);

export interface MenuItem {
  id: PageId;
  label: string;
  icon: string; // a plain symbol, no icon library needed yet
  permission: string;
  section: "Work" | "Data" | "Set up";
  module?: string; // the module (one menu entry with tabs) this page belongs to, if any
  area?: AreaId; // the area of the work this page belongs to (DECISIONS 433): shown only to a person who may view that area
  feature?: string; // the feature switch this page needs (DECISIONS 332). Off: the page is not in the menu
}

// A module is one menu entry that holds several pages as tabs (DECISIONS 54).
export interface ModuleInfo {
  id: string;
  label: string;
  icon: string;
  section: "Work" | "Data" | "Set up";
  blurb: string; // one line shown above the tabs
}

export const MODULES: ModuleInfo[] = [
  { id: "allocation", label: "Allocation", icon: "⇄", section: "Work", blurb: "Allocate gifts to beneficiaries, and see every beneficiary month by month." },
  { id: "governance", label: "Governance", icon: "⚖", section: "Work", blurb: "What is settled before funding or being funded: your standing profile, who signs, due diligence, mandates and calls." },
  { id: "data", label: "Data", icon: "⇅", section: "Data", blurb: "Gifts come in from the CRM, are checked here, and then appear in Gifts." },
  { id: "setup", label: "Settings", icon: "⚙", section: "Set up", blurb: "What needs a person, workflows, benefits and the organisation." },
];

// Rule (DECISIONS 66, 76): the side menu has the gifts, then the three registers (Projects, Partners, Beneficiaries), then Allocation, which matches gifts to beneficiaries. Everything about setting up and checking
// sits behind the Settings gear. Gifts holds both the payments and the commitments (a switch on the page), since they are one thing seen two ways.
export const MENU: MenuItem[] = [
  // Rule (DECISIONS 328): Home is first, so it is where a person lands: the doors into OUTCOMES.
  { id: "home", label: "Home", icon: "⌂", permission: PERMISSIONS.viewWorkOrders, section: "Work", feature: "home" },
  { id: "work-orders", label: "Gifts", icon: "☰", permission: PERMISSIONS.viewWorkOrders, section: "Work", area: "gifts" },
  // Rule (DECISIONS 414): B2B funding. A funder's proposal releases work orders into Gifts, so it sits right after Gifts.
  { id: "proposals", label: "Proposals", icon: "❏", permission: PERMISSIONS.viewWorkOrders, section: "Work", feature: "proposals", area: "proposals" },
  { id: "projects", label: "Projects", icon: "▥", permission: PERMISSIONS.viewWorkOrders, section: "Work", area: "partners" },
  { id: "partners", label: "Partners", icon: "▤", permission: PERMISSIONS.viewWorkOrders, section: "Work", area: "partners" },
  { id: "beneficiaries", label: "Beneficiaries", icon: "☺", permission: PERMISSIONS.viewWorkOrders, section: "Work", area: "beneficiaries" },
  { id: "outcome-records", label: "Outcomes", icon: "◎", permission: PERMISSIONS.viewWorkOrders, section: "Work", area: "assignment" },
  { id: "assignment", label: "Assignment", icon: "⇉", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "allocation", area: "assignment" },
  { id: "confirmation", label: "Confirmation", icon: "✓", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "allocation", area: "assignment" },
  { id: "allocate", label: "Allocate", icon: "⇄", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "allocation", area: "assignment" },
  // Rule (DECISIONS 165): the older list of what gifts are allocated on is not a main menu entry. Outcomes are made by the workflow, so it sits under Allocation until Allocation is rewired onto outcomes in clusters, then it goes.
  { id: "progress", label: "Progress", icon: "▶", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "allocation", area: "progress" },
  { id: "outcome-list", label: "Outcome records (older)", icon: "◍", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "allocation", area: "assignment" },
  { id: "dashboard", label: "Dashboard", icon: "◔", permission: PERMISSIONS.dashboards, section: "Work" },
  // Data (DECISIONS 92): everything about getting gifts in sits in its own area, as in a CRM's data integration. Gifts only shows the result.
  { id: "data-feed", label: "CRM connection", icon: "⇅", permission: PERMISSIONS.settings, section: "Data", module: "data" },
  // Rule (DECISIONS 523): the document store is a connection to an outside system, so it sits in Data beside the CRM connection.
  { id: "data-store", label: "Document store", icon: "⇅", permission: PERMISSIONS.settings, section: "Data", module: "data" },
  { id: "data-files", label: "Upload files", icon: "⇪", permission: PERMISSIONS.settings, section: "Data", module: "data" },
  { id: "audit", label: "Audit", icon: "✓", permission: PERMISSIONS.viewWorkOrders, section: "Data", module: "data", area: "gifts" },
  { id: "sources", label: "Other sources", icon: "⇪", permission: PERMISSIONS.otherSources, section: "Data", module: "data" },
  { id: "attention", label: "Needs attention", icon: "!", permission: PERMISSIONS.viewWorkOrders, section: "Set up", module: "setup", area: "gifts" },
  { id: "workflows", label: "Workflows", icon: "◈", permission: PERMISSIONS.mapFrameworks, section: "Set up", module: "setup", area: "setup" },
  { id: "rules", label: "Rules", icon: "☰", permission: PERMISSIONS.mapFrameworks, section: "Set up", module: "setup", area: "setup" },
  { id: "benefits", label: "Benefits", icon: "◉", permission: PERMISSIONS.mapFrameworks, section: "Set up", module: "setup", area: "setup" },
  { id: "templates", label: "Templates", icon: "✉", permission: PERMISSIONS.mapFrameworks, section: "Set up", module: "setup", feature: "templates", area: "communications" },
  // Rule (DECISIONS 353): Communications is setup and a daily check, so it sits behind the Settings gear next to Templates. A count of what is waiting shows on Needs attention and Home.
  { id: "communications", label: "Communications", icon: "✉", permission: PERMISSIONS.mapFrameworks, section: "Set up", module: "setup", feature: "outbox", area: "communications" },
  { id: "users", label: "Users", icon: "☺", permission: PERMISSIONS.settings, section: "Set up", module: "setup", feature: "users" },
  { id: "settings", label: "Organisation", icon: "⚙", permission: PERMISSIONS.settings, section: "Set up", module: "setup" },
  // Rule (DECISIONS 510): a sandbox carries its own testing checklist, behind the Settings gear. It is shown nowhere else (the "sandbox" feature is on only in a sandbox, see draw.ts).
  { id: "testing", label: "Testing checklist", icon: "✓", permission: PERMISSIONS.viewWorkOrders, section: "Set up", module: "setup", feature: "sandbox" },
  // Rule (DECISIONS 515): Governance is one menu entry with seven tabs, behind its own switch and its own area, shown in the Work part of the menu. It is last in this list so nobody lands on it by default.
  { id: "gov-profile", label: "Profile", icon: "⚖", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "governance", feature: "governance", area: "governance" },
  { id: "gov-relations", label: "Relationships", icon: "⚖", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "governance", feature: "governance", area: "governance" },
  { id: "gov-mous", label: "MoUs", icon: "⚖", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "governance", feature: "governance", area: "governance" },
  { id: "gov-files", label: "Due diligence", icon: "⚖", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "governance", feature: "governance", area: "governance" },
  { id: "gov-protocol", label: "Protocol", icon: "⚖", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "governance", feature: "governance", area: "governance" },
  { id: "gov-mandates", label: "Mandates", icon: "⚖", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "governance", feature: "governance", area: "governance" },
  { id: "gov-calls", label: "Calls for proposal", icon: "⚖", permission: PERMISSIONS.viewWorkOrders, section: "Work", module: "governance", feature: "governance", area: "governance" },
];

// Rule: a person must hold the access permission, then each item needs its own permission.
// Rule (DECISIONS 510): "sandbox" is not a feature a person switches. It is on only where the caller says the organisation is a sandbox, so by default it is off.
export function visibleMenu(permissions: string[], featureOn: (id: string) => boolean = (id) => id !== "sandbox"): MenuItem[] {
  if (!permissions.includes(PERMISSIONS.access)) return [];
  // Rule (DECISIONS 433): a page of an area of the work is shown to a person who may view that area; an older sign-in is read by its broad permission, exactly as before (areas.ts). Any other page needs its own permission.
  return MENU.filter((m) => (m.area === undefined ? permissions.includes(m.permission) : canArea(permissions, m.area, "view")) && (m.feature === undefined || featureOn(m.feature)));
}

// The first page a person lands on: the first item they may see, or null when they have none.
export const landingPage = (permissions: string[], featureOn?: (id: string) => boolean): PageId | null => visibleMenu(permissions, featureOn)[0]?.id ?? null;

// One entry in the side menu: a plain page, or a module with its pages (shown as tabs).
export interface MenuEntry {
  id: string; // the module id, or the page id for a plain page
  label: string;
  icon: string;
  section: "Work" | "Data" | "Set up";
  pages: MenuItem[]; // the pages this person may see in it, first is where the entry opens
  module?: ModuleInfo;
}

// Rule: pages of a module collapse into one entry allocated where its first allowed page was. A module with no allowed page does not appear.
export function menuEntries(permissions: string[], featureOn?: (id: string) => boolean): MenuEntry[] {
  const out: MenuEntry[] = [];
  for (const m of visibleMenu(permissions, featureOn)) {
    const mod = m.module ? MODULES.find((x) => x.id === m.module) : undefined;
    if (!mod) {
      out.push({ id: m.id, label: m.label, icon: m.icon, section: m.section, pages: [m] });
      continue;
    }
    const have = out.find((e) => e.id === mod.id);
    if (have) have.pages.push(m);
    else out.push({ id: mod.id, label: mod.label, icon: mod.icon, section: mod.section, pages: [m], module: mod });
  }
  return out;
}

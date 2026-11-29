/**
 * fixture.ts
 *
 * What it does: an invented organisation for the outbox tests (DECISIONS 352): two gifts, a sponsorship that is monthly and a water pump paid once, with their donors, partner, project, beneficiary and progress. Nothing here is real. A test changes the pieces it cares about.
 * Who calls it: the tests of this module and the server tests of the outbox. Depends on: the starter workflows and templates. Not used by the app.
 * Data flow: static data and small builders in; a BuildInput out.
 */

import { addStarterWorkflows } from "../02-project-rules/workflows.js";
import { starterOutcomeTypes } from "../05-outcomes/outcome-types.js";
import type { ProgressEntry } from "../12-progress/progress.js";
import { applyTemplateAction, emptyTemplates, type Templates } from "../22-templates/templates.js";
import type { BuildInput } from "./build.js";
import { emptyOutbox } from "./types.js";

export const TODAY = "2026-11-29";
export const NOW = "2026-11-29T09:00:00.000Z";
const added = addStarterWorkflows([], starterOutcomeTypes());
export const FRAMEWORKS = added.frameworks;
export const TYPES = added.types;
export const FULL_LIBRARY = (applyTemplateAction(emptyTemplates(), { action: "tpl-starters" }, "Sample Admin", "2026-11-01T00:00:00.000Z") as { value: Templates }).value;

// One line of a payment, as the connector keeps it.
const line = (over: Record<string, unknown>): never => ({ key: "L1", lineId: "L1", transactionRef: "T1", paidDate: "2026-07-01", supporterId: "D-1", supporterName: "Sample Supporter A", group: "", itemId: "ORP", itemName: "Orphan Sponsorship", amount: 20, quantity: 1, currency: "GBP", intention: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", status: "ready", frameworkId: "orphan-sponsorship", ...over }) as never;

export const WORK_ORDERS = [
  line({ key: "S1", subscriptionId: "601", paidDate: "2026-07-01", instalmentNumber: "1" }),
  line({ key: "S2", subscriptionId: "601", paidDate: "2026-08-01", instalmentNumber: "2" }),
  line({ key: "S3", subscriptionId: "601", paidDate: "2026-09-01", instalmentNumber: "3" }),
  line({ key: "L20", supporterId: "D-2", supporterName: "Sample Supporter B", itemId: "WAT", itemName: "Small Pump", amount: 30, paidDate: "2026-08-20", frameworkId: "water-pump" }),
];

// A step taken by a person on an invented day.
export const step = (key: string, kind: ProgressEntry["kind"], id: string, at: string): ProgressEntry => ({ key, kind, id, at: `${at}T10:00:00.000Z`, by: "Sample Admin" });
// Every step before the report of the sponsorship, done in good time.
export const READY_FOR_REPORT: ProgressEntry[] = [
  step("sub:601", "phase", "basic-details", "2026-07-05"), step("sub:601", "phase", "in-delivery", "2026-07-30"), step("sub:601", "phase", "delivered", "2026-08-10"), step("sub:601", "stage", "review", "2026-08-12"),
];

export function world(over: Partial<BuildInput> = {}): BuildInput {
  let n = 0;
  return {
    today: TODAY, nowIso: NOW, library: FULL_LIBRARY.records, settings: { baseUrl: "https://reports.example.org", givingUrl: "https://giving.example.org/give", organisation: "Sample Foundation" },
    graceDays: 15, renewalDays: 60, newToken: () => `token${String(++n).padStart(4, "0")}`,
    workOrders: WORK_ORDERS, frameworks: FRAMEWORKS, outcomeTypes: TYPES, behind: {},
    assignments: [{ key: "sub:601", partnerId: "P-1", giftProjectId: "GP-1", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-02T00:00:00.000Z", batch: 1 }, { key: "L20", partnerId: "P-1", giftProjectId: "GP-1", itemId: "WAT", parts: 1, how: "auto", at: "2026-08-21T00:00:00.000Z", batch: 1 }],
    allocations: [
      { key: "sub:601", kind: "beneficiary", enrolmentId: "EN-0001", outcomeRef: "", giftProjectId: "GP-1", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-03T00:00:00.000Z" },
      { key: "L20", kind: "outcome", enrolmentId: "", outcomeRef: "PMP-0007", giftProjectId: "GP-1", itemId: "WAT", parts: 1, how: "auto", at: "2026-08-25T00:00:00.000Z" },
    ],
    progress: READY_FOR_REPORT,
    partners: [{ id: "P-1", name: "Sample Care Partners" }], giftProjects: [{ id: "GP-1", name: "Aghosh Orphan Home" }],
    beneficiaries: [{ id: "B-0001", name: "Sample Beneficiary 022" }], enrolments: [{ id: "EN-0001", beneficiaryId: "B-0001" }],
    batchSize: () => 10,
    ...over,
  } as BuildInput;
}
export const emptyBox = emptyOutbox;

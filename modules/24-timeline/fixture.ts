/**
 * fixture.ts
 *
 * What it does: an invented organisation for the timeline tests (DECISIONS 353): a recurring sponsorship that went through every stage, a water pump funded by one gift, a second child the sponsorship once went to, and a message about each. Names and IDs are made up.
 * Who calls it: the tests of this module and of the server's history read. Depends on: types.ts. Not used by the app.
 * Data flow: static data and one builder in; a TimelineState out.
 */

import type { ChangeSummary, TimelineState } from "./types.js";

export const DONOR = "Sample Supporter A";
export const SECRET_LINK = "https://reports.example.org/r/token0001";
export const SECRET_SUBJECT = "Your update from Sample Foundation";

export function state(over: Partial<TimelineState> = {}): TimelineState {
  return {
    workOrders: [
      { key: "S1", paidDate: "2026-07-01", supporterName: DONOR, itemName: "Orphan Sponsorship", subscriptionId: "601", instalmentNumber: "1", instalmentCount: "12" },
      { key: "S2", paidDate: "2026-08-01", supporterName: DONOR, itemName: "Orphan Sponsorship", subscriptionId: "601", instalmentNumber: "2", instalmentCount: "12" },
      { key: "L20", paidDate: "2026-08-20", supporterName: "Sample Supporter B", itemName: "Small Pump", subscriptionId: "", instalmentNumber: "", instalmentCount: "" },
    ],
    assignments: [
      { key: "sub:601", partnerId: "P-1", giftProjectId: "GP-1", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-02T09:00:00.000Z", batch: 1 },
      { key: "L20", partnerId: "P-1", giftProjectId: "GP-1", itemId: "WAT", parts: 1, how: "manual", at: "2026-08-21T09:00:00.000Z", batch: 1 },
    ],
    confirmations: [
      { key: "sub:601", partnerId: "P-1", answer: "rejected", at: "2026-07-03T09:00:00.000Z", by: "Pat Partner", reason: "No room this month" },
      { key: "sub:601", partnerId: "P-1", answer: "confirmed", at: "2026-07-05T09:00:00.000Z", by: "Pat Partner", reason: "" },
    ],
    allocations: [
      { key: "sub:601", kind: "beneficiary", enrolmentId: "EN-0002", outcomeRef: "", giftProjectId: "GP-1", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-06T09:00:00.000Z", to: "2026-08-15", endReason: "moved" },
      { key: "sub:601", kind: "beneficiary", enrolmentId: "EN-0001", outcomeRef: "", giftProjectId: "GP-1", itemId: "ORP", parts: 1, how: "manual", at: "2026-08-15T09:00:00.000Z" },
      { key: "L20", kind: "outcome", enrolmentId: "", outcomeRef: "PMP-0007", giftProjectId: "GP-1", itemId: "WAT", parts: 1, how: "auto", at: "2026-08-25T09:00:00.000Z" },
    ],
    progress: [
      { key: "sub:601", kind: "phase", id: "basic-details", at: "2026-07-10T09:00:00.000Z", by: "Pat Partner" },
      { key: "sub:601", kind: "stage", id: "review", at: "2026-08-20T09:00:00.000Z", by: "Sam Manager" },
      { key: "sub:601", kind: "reject", id: "review", reason: "The photo is missing", at: "2026-08-12T09:00:00.000Z", by: "Sam Manager" },
      { key: "sub:601", kind: "stage", id: "report", at: "2026-09-01T09:00:00.000Z", by: "Sam Manager" },
      { key: "sub:601", kind: "stage", id: "complete", at: "2026-09-02T09:00:00.000Z", by: "Sam Manager" },
      { key: "sub:601", kind: "stage", id: "feedback", at: "2026-09-10T09:00:00.000Z", by: "Sam Manager" },
      { key: "P-1|1", kind: "batch", id: "closed", at: "2026-09-12T09:00:00.000Z", by: "Sam Manager" },
      { key: "L20", kind: "phase", id: "in-delivery", at: "2026-09-01T09:00:00.000Z", by: "Pat Partner" },
    ],
    enrolments: [
      { id: "EN-0001", beneficiaryId: "B-0001", giftProjectId: "GP-1", clusterId: "C", itemId: "ORP", role: "", status: "active", since: "2026-06-01" },
      { id: "EN-0002", beneficiaryId: "B-0002", giftProjectId: "GP-1", clusterId: "C", itemId: "ORP", role: "", status: "active", since: "2026-06-02" },
    ],
    beneficiaries: [{ id: "B-0001", name: "Sample Beneficiary 022", registeredOn: "2026-05-30" }, { id: "B-0002", name: "Sample Beneficiary 023" }],
    partners: [{ id: "P-1", name: "Sample Care Partners" }],
    outbox: [
      { id: "report:sub:601:1", kind: "report", sendDate: "2026-09-01", donorId: "D-1", donorName: DONOR, email: "", giftKey: "sub:601", benefit: "Orphan Sponsorship", templateId: "T", templateName: "Progress", templateVersion: 1, subject: SECRET_SUBJECT, reportToken: "token0001", reportLink: SECRET_LINK, status: "sent", statusAt: "2026-09-01T10:00:00.000Z", statusNote: "", flags: {}, mergeValues: {} },
    ] as never,
    projectNames: { "GP-1": "Aghosh Orphan Home" },
    itemNames: { ORP: "Orphan Sponsorship", WAT: "Small Pump" },
    stepLabels: { "basic-details": "Basic details", "in-delivery": "In delivery" },
    ...over,
  };
}

export const logEntry = (c: Partial<ChangeSummary> & Pick<ChangeSummary, "section" | "key" | "change">): ChangeSummary => ({ at: "2026-09-20T08:00:00.000Z", by: "Sam Manager", action: "x", fields: {}, ...c });

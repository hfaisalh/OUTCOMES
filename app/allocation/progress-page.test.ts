/**
 * progress-page.test.ts
 *
 * What it does: tests the Progress page (DECISIONS 232) on invented gifts: only allocated gifts are listed, the next step and its button, a late phase is flagged, and the tiles filter. These tests double as examples.
 * Who calls it: vitest. Depends on: progress-page.ts.
 */
import { describe, expect, it } from "vitest";
import { progressPage } from "./progress-page";
import { progressWindowHtml } from "./progress-window";
import type { View } from "../shared/pages";
import type { WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import type { Project } from "../../modules/06-projects/projects";

const wo = (key: string): WorkOrder => ({
  key, lineId: key, transactionRef: `T-${key}`, paidDate: "2026-10-05", supporterId: "S1", supporterName: `Donor ${key}`, group: "", itemId: "I11", itemName: "Small Pump", amount: 30, quantity: 1,
  intention: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", frameworkId: "wf", categoryId: "water", status: "ready",
}) as WorkOrder;
const partner = { id: "trust", name: "Sample Trust", aliases: [], levels: [], types: [], status: "active", ddStatus: "approved", ddReview: "2099-01-01", itemIds: ["I11"], capacities: { I11: 50 } } as unknown as Project;
const asg = (key: string) => ({ key, partnerId: "trust", giftProjectId: "", itemId: "I11", parts: 1, how: "auto" as const, at: "2026-10-06T09:00:00Z" });
const place = (key: string) => ({ key, kind: "outcome" as const, enrolmentId: "", outcomeRef: `OUT-${key}`, giftProjectId: "", itemId: "I11", parts: 1, how: "auto" as const, at: "2026-11-01T09:00:00Z" });
const fw = { id: "wf", name: "Pump", unitsPerBeneficiary: 1, unit: "pump", cycle: "one_off", reportType: "r", stages: [{ id: "check", label: "Basic check", days: 14, needs: [], photo: false, canPause: true, tell: "" }] };
const view = (over: Partial<View> = {}): View => ({
  workOrders: [wo("G01"), wo("G02"), wo("G03")], projects: [partner], giftProjects: [], today: "2026-11-26", frameworks: [fw] as unknown as View["frameworks"],
  assignments: { records: [asg("G01"), asg("G02"), asg("G03")] }, allocations: { records: [place("G01"), place("G02")], counter: 2 }, progress: { records: [] }, review: [], ...over,
}) as View;

describe("the Progress page", () => {
  it("lists only placed gifts, with the next step as a button, and flags a phase past its due day as late advice", () => {
    const html = progressPage(view());
    expect(html).toContain("<h1>Progress</h1>");
    expect(html).toContain("Donor G01");
    expect(html).not.toContain("Donor G03"); // assigned but not allocated yet
    expect(html).toContain('data-prg="next" data-key="G01">Done: Basic check');
    expect(html).toContain("Late 11 days"); // allocated 01/11, the check was due in 14 days, which was 15/11
    expect(html).toContain('metric tile warn" data-tile="prg:late" aria-pressed="false"><b>2</b><span>Late</span>');
  });
  it("shows a gift whose steps are all taken as complete, and filters by the tile chosen", () => {
    const steps = ["check", "review", "report", "complete", "feedback"].map((id, i) => ({ key: "G01", kind: (id === "check" ? "phase" : "stage") as "phase" | "stage", id, at: `2026-11-1${i}T00:00:00Z`, by: "Sam" }));
    const html = progressPage(view({ progress: { records: steps } }));
    expect(html).toContain("All steps taken");
    expect(html).toContain('data-tile="prg:complete" aria-pressed="false"><b>1</b><span>Complete</span>');
    const only = progressPage(view({ progress: { records: steps }, prgFilter: "complete" }));
    expect(only).toContain("Donor G01");
    expect(only).not.toContain("Donor G02");
  });
  it("asks for a placed gift when there is none", () => {
    expect(progressPage(view({ allocations: { records: [], counter: 0 } }))).toContain("No gift is allocated yet");
  });
});

describe("a living gift on the Progress page (decision 319)", () => {
  it("is shown as ongoing with its round once its loop is running", async () => {
    const { progressOf } = await import("../../modules/12-progress/progress");
    const steps = { phases: [], review: false, feedback: false, loop: { everyDays: 30 } };
    const recs = [{ key: "k", kind: "stage" as const, id: "report", at: "2026-11-02T00:00:00Z", by: "T" }, { key: "k", kind: "stage" as const, id: "complete", at: "2026-11-03T00:00:00Z", by: "T" }];
    const p = progressOf("k", "2026-11-01T00:00:00Z", recs, steps, "2026-11-20");
    expect(p.ongoing).toBe(true);
    expect(p.round).toBe(2);
  });
});

describe("the review window on the Progress page (decisions 320, 322)", () => {
  const phase = { key: "G01", kind: "phase" as const, id: "check", at: "2026-11-10T00:00:00Z", by: "Sam" };
  it("shows a Review button on a row waiting for review, and every row opens its window", () => {
    const html = progressPage(view({ progress: { records: [phase] } }));
    expect(html).toContain('data-prgwin="G01"');
    expect(html).toContain('class="primary" data-prgwin="G01">Review');
    expect(html).not.toContain('data-prg="reject"'); // the decision is in the window, not in the row
    expect(html).toContain('data-prg="next" data-key="G02">Done: Basic check'); // another step keeps its one-click button
  });
  it("opens at Review on the Gift tab, with a tab for what it funds and one for the decision (DECISIONS 360)", () => {
    const html = progressWindowHtml(view({ progress: { records: [phase] } }), "G01");
    expect(html).toContain("Ready for your review");
    expect(html).toMatch(/role="tab"[^>]*>Gift</);
    expect(html).toMatch(/role="tab"[^>]*>Outcome</);
    expect(html).toMatch(/role="tab"[^>]*>Review</);
    expect(html).toContain("Donor G01");
    expect(html).toContain("OUT-G01"); // what it funds
    expect(html).toContain("Basic check");
    expect(html).toContain('data-rj="G01"');
    expect(html).toContain('data-prg="reject" data-key="G01" data-prgwinclose="1"');
  });
  it("offers Reviewed only once the gift and the outcome are ticked, and says what is left", () => {
    const recs = { progress: { records: [phase] } };
    const none = progressWindowHtml(view(recs), "G01");
    expect(none).toMatch(/data-prg="next" data-key="G01" data-prgwinclose="1" disabled>Reviewed/);
    expect(none).toContain("2 left");
    const one = progressWindowHtml(view(recs), "G01", { gift: true, subject: false, report: false });
    expect(one).toMatch(/data-rv-check="gift" checked/);
    expect(one).toContain("1 left");
    const all = progressWindowHtml(view(recs), "G01", { gift: true, subject: true, report: false });
    expect(all).toContain('data-prg="next" data-key="G01" data-prgwinclose="1">Reviewed');
    expect(all).not.toContain("left.");
  });
  it("lets Reject through with nothing ticked, and does not ask for ticks before the review step", () => {
    expect(progressWindowHtml(view({ progress: { records: [phase] } }), "G01")).toContain('data-prg="reject" data-key="G01" data-prgwinclose="1">Reject');
    const early = progressWindowHtml(view(), "G01");
    expect(early).not.toContain("data-rv-check");
    expect(early).toMatch(/role="tab"[^>]*>Steps</);
  });
  it("says in words what an outcome is checked against, and shows a beneficiary's details with the gaps said", () => {
    expect(progressWindowHtml(view({ progress: { records: [phase] } }), "G01")).toContain("keep an outcome's own details yet");
    const person = { id: "PRS-1", kind: "person", name: "Sample Child", status: "active", area: "", notes: "", dob: "2016-03-01", gender: "", guardian: "", guardianRelation: "", placeOfBirth: "", idNumber: "", fatherStatus: "", motherStatus: "", eligibility: "", eligibilityNote: "", partnerId: "", partnerRef: "", memberIds: [] };
    const ben = view({ progress: { records: [phase] }, beneficiaries: { records: [person], counters: {} } as never, enrolments: { records: [{ id: "EN-1", beneficiaryId: "PRS-1", giftProjectId: "gp", clusterId: "c", itemId: "I11", role: "", status: "active", since: "2026-10-01" }], counter: 1 } as never, allocations: { records: [{ key: "G01", kind: "beneficiary" as const, enrolmentId: "EN-1", outcomeRef: "", giftProjectId: "", itemId: "I11", parts: 1, how: "auto" as const, at: "2026-11-01T09:00:00Z" }], counter: 1 } });
    const html = progressWindowHtml(ben, "G01");
    expect(html).toMatch(/role="tab"[^>]*>Beneficiary</);
    expect(html).toContain("Sample Child");
    expect(html).toContain("10 years old");
    expect(html).toContain('<span class="muted">Not recorded</span>'); // the guardian is missing and it says so
    expect(html).not.toContain("national"); // the ID number itself is never shown
  });
  it("shows why a rejected gift was sent back, and its history", () => {
    const rej = { key: "G01", kind: "reject" as const, id: "review", at: "2026-11-12T00:00:00Z", by: "The organisation", reason: "Photo is blurred" };
    const html = progressWindowHtml(view({ progress: { records: [phase, rej] } }), "G01");
    expect(html).toContain("Sent back to the partner (Basic check): Photo is blurred");
    expect(html).toContain("Sent back before");
    expect(html).not.toContain('data-prg="reject"'); // it is with the partner again, so there is nothing to reject yet
  });
  it("waits for the partner in a workflow with no phases: nothing to review until the partner says it is delivered (DECISIONS 360)", () => {
    const none = { ...fw, stages: [] };
    const waiting = progressWindowHtml(view({ frameworks: [none] as unknown as View["frameworks"] }), "G01");
    expect(waiting).toContain("Delivered by the partner");
    expect(waiting).not.toContain('data-prg="reject" data-key="G01"');
    const delivered = { key: "G01", kind: "phase" as const, id: "delivered", at: "2026-11-10T00:00:00Z", by: "Partner" };
    expect(progressWindowHtml(view({ frameworks: [none] as unknown as View["frameworks"], progress: { records: [delivered] } }), "G01")).toContain('data-prg="reject" data-key="G01"');
  });
  it("is empty for a gift that is not allocated", () => {
    expect(progressWindowHtml(view(), "G03")).toBe("");
  });
});

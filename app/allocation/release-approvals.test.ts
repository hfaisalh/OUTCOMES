/**
 * release-approvals.test.ts
 *
 * What it does: tests the Release approvals tab (DECISIONS 339) on invented data: who is listed, what a manager can press, the warning list inside the grace days, and that a person who may not decide sees no buttons.
 * Who calls it: vitest. Depends on: release-approvals.ts.
 */
import { describe, expect, it } from "vitest";
import { releaseCount, releaseTab } from "./release-approvals";
import type { View } from "../shared/pages";

const rec = (key: string, enrolmentId: string) => ({ key, kind: "beneficiary" as const, enrolmentId, outcomeRef: "", giftProjectId: "gp", itemId: "I1", parts: 3, how: "auto" as const, at: "2026-01-02T00:00:00Z" });
const view = (over: Partial<View> = {}): View => ({
  graceDays: 15, behind: { "sub:S1": 30, "sub:S2": 6 }, releases: [{ key: "sub:S1", days: 30 }], releaseHolds: [], releaseLog: [],
  workOrders: [{ subscriptionId: "S1", itemName: "Orphan Sponsorship", supporterName: "Invented Donor One" }, { subscriptionId: "S2", itemName: "Orphan Sponsorship", supporterName: "Invented Donor Two" }],
  allocations: { records: [rec("sub:S1", "EN-1"), rec("sub:S2", "EN-2")], counter: 0 },
  enrolments: { records: [{ id: "EN-1", beneficiaryId: "B1" }, { id: "EN-2", beneficiaryId: "B2" }] },
  beneficiaries: { records: [{ id: "B1", name: "Amina" }, { id: "B2", name: "Bilal" }], counters: {} },
  assignments: { records: [{ key: "sub:S1", partnerId: "trust" }, { key: "sub:S2", partnerId: "trust" }] },
  projects: [{ id: "trust", name: "Sample Trust" }], ...over,
}) as unknown as View;

describe("the Release approvals tab", () => {
  it("lists a sponsor behind for longer than the grace days with the two choices, and counts it", () => {
    const html = releaseTab(view());
    expect(releaseCount(view())).toBe(1);
    expect(html).toContain("Amina");
    expect(html).toContain("<b>30</b> days");
    expect(html).toContain('data-rel="approve" data-key="sub:S1"');
    expect(html).toContain('data-rel="wait" data-key="sub:S1"');
    expect(html).toContain('data-rel-days="sub:S1"');
  });
  it("shows a gift behind but inside the grace days as a warning with no buttons", () => {
    const html = releaseTab(view());
    expect(html).toContain("Behind, inside the 15 days");
    expect(html).toContain("Bilal");
    expect(html).not.toContain('data-key="sub:S2"');
  });
  it("shows the ones being kept waiting, and the latest releases", () => {
    const html = releaseTab(view({ releases: [], releaseHolds: [{ key: "sub:S1", until: "2026-12-05", by: "Sam", at: "x" }], releaseLog: [{ commitmentKey: "sub:Z", outcomeId: "", by: "Sam", at: "2026-11-20T00:00:00Z", daysOverdue: 21 }] }));
    expect(html).toContain("Being kept waiting");
    expect(html).toContain("Until 05/12/26");
    expect(html).toContain("released after 21 days, by Sam");
  });
  it("says so when no one is behind, and hides the buttons from a person who may not decide", () => {
    expect(releaseTab(view({ releases: [], behind: {} }))).toContain("No sponsor is behind for longer than the grace days.");
    expect(releaseTab(view({ canDecideReleases: false }))).not.toContain("data-rel=");
  });
  it("does not trust a name as HTML", () => {
    expect(releaseTab(view({ beneficiaries: { records: [{ id: "B1", name: "<b>x</b>" }], counters: {} } } as Partial<View>))).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});

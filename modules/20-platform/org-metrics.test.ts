/**
 * org-metrics.test.ts
 *
 * What it does: examples of an organisation's figures and the totals for the OUTCOMES administrator's dashboard (DECISIONS 423): a recurring gift counted once, assigned and complete, people by type, the latest sign-in, and counts only.
 * Who calls it: npm test. Depends on: org-metrics.ts and the dashboard screen. Invented organisations only.
 */

import { describe, expect, it } from "vitest";
import { platformDashboardHtml } from "../../app/platform/platform-dashboard";
import { orgMetrics, totalsOf } from "./org-metrics";

const m = orgMetrics({
  workOrders: [{ key: "a", subscriptionId: "S1" }, { key: "b", subscriptionId: "S1" }, { key: "c", subscriptionId: "" }, { key: "x", subscriptionId: "", status: "excluded" }],
  assignments: { records: [{ key: "sub:S1" }, { key: "c" }] },
  progress: { records: [{ key: "c", kind: "stage", id: "complete" }] },
  projects: [{ status: "active" }, { status: "pending" }],
  beneficiaries: { records: [1, 2, 3] }, proposals: { funders: [1], records: [1, 2] },
  logins: [{ role: "admin", lastSignIn: "2026-12-01T10:00:00Z" }, { role: "partner" }, { role: "funder", lastSignIn: "2026-12-02T08:00:00Z" }],
});

describe("an organisation's figures", () => {
  it("counts a recurring plan once, and what is assigned and complete", () => {
    expect([m.gifts, m.recurring, m.assigned, m.complete]).toEqual([2, 1, 2, 1]);
  });
  it("counts partners, beneficiaries, funders, proposals and people by type, and keeps the latest sign-in", () => {
    expect([m.partners, m.activePartners, m.served, m.funders, m.proposals]).toEqual([2, 1, 3, 1, 2]);
    expect(m.people).toEqual({ organisation: 1, partner: 1, funder: 1 });
    expect(m.lastSignIn).toBe("2026-12-02T08:00:00Z");
  });
  it("adds organisations up", () => {
    expect(totalsOf([m, m]).gifts).toBe(4);
  });
});

describe("the dashboard", () => {
  it("leaves sandboxes out of the totals and says so", () => {
    const html = platformDashboardHtml([{ id: "a", name: "Live Org", kind: "production", metrics: m } as never, { id: "b", name: "Test Org", kind: "test", metrics: m } as never]);
    expect(html).toContain("1 sandbox not counted");
    expect(html).toContain('Test Org</b> <span class="pill unrouted">Sandbox</span>');
    expect(html).toMatch(/title="Gifts to fulfil, [^"]*"><b>2<\/b><span>Gifts<\/span>/); // one or two words on the tile, the detail on hover (decision 432)
  });
});

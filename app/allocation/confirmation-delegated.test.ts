/**
 * confirmation-delegated.test.ts
 *
 * What it does: tests the "Delegated" mark on the staff's Confirmation tab (DECISIONS 437, 439): a gift a super partner took to its own organisation says so beside Confirmed, and an ordinary confirmed gift does not. Invented rows only.
 * Who calls it: vitest. Depends on: confirmation-rows.ts.
 */

import { describe, expect, it } from "vitest";
import { answerCell, type Row } from "./confirmation-rows";

const row = (over: Partial<Row> = {}): Row => ({ key: "a1", gift: "Sample Supporter · Small Pump", site: "", currency: "GBP", partnerId: "p1", partner: "Sample Care Partners", batch: 1, assigned: "2026-11-20", st: { state: "confirmed", due: "2026-11-27", lateDays: 0, answeredAt: "2026-11-21T09:00:00Z", reason: "" } as Row["st"], onBehalf: false, by: "Test world", ...over });

describe("a delegated gift on the Confirmation tab", () => {
  it("says Delegated beside Confirmed, in words, with what it means on hover", () => {
    const html = answerCell(row({ delegated: true }));
    expect(html).toContain("Confirmed</span>");
    expect(html).toContain('<span class="pill blue" title="The super partner took this gift to its own organisation');
    expect(html).toContain(">Delegated</span>");
  });
  it("is not shown on a gift the partner delivers itself, or on one still waiting", () => {
    expect(answerCell(row())).not.toContain("Delegated");
    expect(answerCell(row({ delegated: true, st: { state: "waiting", due: "2026-12-30", lateDays: 0, answeredAt: "", reason: "" } as Row["st"] }))).not.toContain("Delegated");
  });
});

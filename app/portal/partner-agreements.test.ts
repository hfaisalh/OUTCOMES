/**
 * partner-agreements.test.ts
 *
 * What it does: tests the partner's "Your agreements" card (DECISIONS 343) on invented agreements: nothing when there are none, the buttons only for an agreement waiting for the partner, the decline box, and that a name is never trusted as HTML.
 * Who calls it: vitest. Depends on: partner-agreements.ts.
 */
import { describe, expect, it } from "vitest";
import { agreementsCardHtml } from "./partner-agreements";
import type { PartnerSlice } from "../../modules/13-partner-portal/scope";
import type { Agreement } from "../../modules/19-agreements/agreements";
import type { PartnerUi } from "./partner-outcomes";

const ui = (over: Partial<PartnerUi> = {}): PartnerUi => ({ open: [], details: [], lastOpened: "", refusing: null, form: null, csv: null, message: "", error: "", ...over });
const ag = (id: string, over: Partial<Agreement> = {}): Agreement => ({ id, partnerId: "p1", from: "2026-01-01", rates: [{ itemId: "I10", rate: 40, currency: "GBP", inclusive: false, note: "plus travel" }], note: "", createdBy: "Sam", createdAt: "x", orgApproved: { by: "Sam", at: "x" }, ...over });
const slice = (list: Agreement[]): PartnerSlice => ({ agreements: list, itemNames: { I10: "Orphan <care>" } }) as unknown as PartnerSlice;

describe("Your agreements", () => {
  it("shows nothing when the organisation has sent none", () => {
    expect(agreementsCardHtml(slice([]), ui(), "2026-11-28")).toBe("");
  });
  it("offers Approve and Decline only for an agreement waiting for the partner", () => {
    const html = agreementsCardHtml(slice([ag("AGR-0002", { from: "2026-12-01" }), ag("AGR-0001", { partnerApproved: { by: "Pat", at: "x" } })]), ui(), "2026-11-28");
    expect(html).toContain('data-action="pt-agr-approve" data-id="AGR-0002"');
    expect(html).toContain('data-action="pt-agr-decline" data-id="AGR-0002"');
    expect(html).not.toContain('data-id="AGR-0001"');
    expect(html).toContain("Active");
    expect(html).toContain("Extra costs may be added");
    expect(html).toContain("GBP 40.00");
  });
  it("opens the reason box when declining, and shows why a declined agreement was declined", () => {
    const html = agreementsCardHtml(slice([ag("AGR-0002")]), ui({ agrDeclining: "AGR-0002" }), "2026-11-28");
    expect(html).toContain('id="pt-agr-reason"');
    expect(html).toContain("pt-agr-decline-send");
    expect(agreementsCardHtml(slice([ag("AGR-0003", { declined: { by: "Pat", at: "x", reason: "Too low" } })]), ui(), "2026-11-28")).toContain("You declined: Too low");
  });
  it("does not trust a benefit name as HTML", () => {
    expect(agreementsCardHtml(slice([ag("AGR-0001")]), ui(), "2026-11-28")).toContain("Orphan &lt;care&gt;");
  });
});

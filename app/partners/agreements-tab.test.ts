/**
 * agreements-tab.test.ts
 *
 * What it does: tests the Agreements tab of the partner window (DECISIONS 343) on invented agreements: the library with each status and its buttons, the form for a new agreement starting from the last rates, and that names are never trusted as HTML.
 * Who calls it: vitest. Depends on: agreements-tab.ts.
 */
import { describe, expect, it } from "vitest";
import { agreementsTabHtml, diffHtml } from "./agreements-tab";
import type { Agreement } from "../../modules/19-agreements/agreements";
import type { View } from "../shared/pages";

const rate = { itemId: "I10", rate: 40, currency: "GBP", inclusive: true };
const ag = (id: string, over: Partial<Agreement> = {}): Agreement => ({ id, partnerId: "p1", from: "2026-01-01", rates: [rate], note: "", createdBy: "Sam", createdAt: "x", ...over });
const view = (records: Agreement[], over: Partial<View> = {}): View => ({ today: "2026-11-28", agreements: { records, counter: records.length }, canSendAgreements: true, workOrders: [], ...over }) as unknown as View;
const items = [{ id: "I10", name: "Orphan Sponsorship" }, { id: "I11", name: "Hifz" }];

describe("the Agreements tab", () => {
  it("says so when there is no agreement, and offers a new one", () => {
    const html = agreementsTabHtml(view([]), "p1", items);
    expect(html).toContain("No agreement yet");
    expect(html).toContain('data-agr="new"');
  });
  it("shows each agreement with its status and only the buttons that fit it", () => {
    const sent = { orgApproved: { by: "Sam", at: "2026-02-01T00:00:00Z" } };
    const html = agreementsTabHtml(view([ag("AGR-0001", { ...sent, partnerApproved: { by: "Pat", at: "2026-02-02T00:00:00Z" } }), ag("AGR-0002", { from: "2026-12-01", ...sent }), ag("AGR-0003", { from: "2027-01-01" })]), "p1", items);
    expect(html).toContain("Active");
    expect(html).toContain("Awaiting the partner");
    expect(html).toContain("Draft");
    expect(html).toContain('data-agr="withdraw" data-id="AGR-0002"'); // sent, not answered: can be taken back
    expect(html).toContain('data-agr="send" data-id="AGR-0003"'); // a draft: can be approved and sent
    expect(html).toContain('data-agr="remove" data-id="AGR-0003"');
    expect(html).toContain('data-agr="revise" data-id="AGR-0001"'); // an approved agreement is revised, never edited
    expect(html).not.toContain('data-agr="edit" data-id="AGR-0001"');
  });
  it("hides Approve and send from a person who may not approve for the organisation", () => {
    expect(agreementsTabHtml(view([ag("AGR-0003")], { canSendAgreements: false }), "p1", items)).not.toContain('data-agr="send"');
  });
  it("starts a new agreement from the last rates, so a price change only means editing the numbers", () => {
    const sent = { orgApproved: { by: "Sam", at: "x" }, partnerApproved: { by: "Pat", at: "x" } };
    const html = agreementsTabHtml(view([ag("AGR-0001", sent)], { agrEdit: "new" }), "p1", items);
    expect(html).toContain("New version of AGR-0001");
    expect(html).toContain("What is different from AGR-0001");
    expect(html).toContain('value="40"'); // the last rate for the first benefit
    expect(html).toContain("Hifz"); // a benefit with no rate yet is listed, unticked
  });
  it("shows a declined agreement's reason, and an error that stopped a save", () => {
    const html = agreementsTabHtml(view([ag("AGR-0001", { orgApproved: { by: "Sam", at: "x" }, declined: { by: "Pat", at: "x", reason: "Too low" } })], { agrEdit: "AGR-0001", agrError: "Give the day the agreement starts." }), "p1", items);
    expect(html).toContain("Declined: Too low");
    expect(html).toContain("Give the day the agreement starts.");
    expect(html).toContain("Correct AGR-0001");
  });
  it("does not trust a name as HTML, and shows only this partner's agreements", () => {
    const html = agreementsTabHtml(view([ag("AGR-0001"), ag("AGR-0002", { partnerId: "p2" })]), "p1", [{ id: "I10", name: "<b>x</b>" }]);
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).not.toContain("AGR-0002");
  });
});

describe("revising an agreement (DECISIONS 344)", () => {
  const sent = { orgApproved: { by: "Sam", at: "x" }, partnerApproved: { by: "Pat", at: "x" } };
  const two = { ...rate, itemId: "I11" };
  const base = ag("AGR-0001", { ...sent, rates: [rate, two] });
  it("opens the chosen agreement's rates, ready to change, with a box that lists what is different", () => {
    const html = agreementsTabHtml(view([base], { agrEdit: "new", agrBase: "AGR-0001" }), "p1", items);
    expect(html).toContain("New version of AGR-0001");
    expect(html).toContain("Nothing is different yet.");
    expect(html).toContain('data-base-id="AGR-0001"');
    expect(html).toContain("2 unchanged");
  });
  it("warns about a benefit left out and asks for confirmation, and says what changed", () => {
    const html = agreementsTabHtml(view([base], { agrEdit: "new", agrBase: "AGR-0001", agrDraft: { from: "2026-12-01", note: "", rates: [{ ...rate, rate: 45 }] } }), "p1", items);
    expect(html).toContain("GBP 40.00 to 45.00");
    expect(html).toContain("left out, so it has no rate from the start date");
    expect(html).not.toContain('class="tick ag-dropok" hidden');
  });
  it("hides the confirmation when nothing is left out", () => {
    expect(agreementsTabHtml(view([base], { agrEdit: "new", agrBase: "AGR-0001" }), "p1", items)).toContain("ag-dropok\" hidden");
  });
  it("shows which agreement a version came from", () => {
    expect(agreementsTabHtml(view([ag("AGR-0002", { revises: "AGR-0001" })]), "p1", items)).toContain("Version of AGR-0001");
  });
  it("describes the difference in words and does not trust a name as HTML", () => {
    const html = diffHtml([rate], [{ ...rate, rate: 50 }, { ...two }], () => "<b>x</b>");
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).toContain("added");
  });
});

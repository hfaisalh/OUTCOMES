/**
 * proposals-page.test.ts
 *
 * What it does: checks the Proposals screens draw what the rules say (DECISIONS 414): the list with status words and next step, the proposal window's six tabs, the funders window, and the partner's price request card that never shows the funder's price.
 * Who calls it: npm test. Depends on: the screens in app/proposals and app/portal, and the invented sample of modules/29-proposals.
 */

import { describe, expect, it } from "vitest";
import { sampleApproved, sampleDraft, step } from "../../modules/29-proposals/sample";
import { partnerRequests } from "../../modules/29-proposals/quotes";
import { priceRequestsCardHtml } from "../portal/partner-prices";
import type { View } from "../shared/pages";
import { fundersWindowHtml } from "./funders-window";
import { proposalsPage } from "./proposals-page";
import { newProposalHtml, proposalWindowHtml } from "./proposal-window";

const view = (proposals: ReturnType<typeof sampleDraft>): View => ({ proposals, workOrders: [] } as unknown as View);
const win = (ps: ReturnType<typeof sampleDraft>, canApprove = true) => proposalWindowHtml({ proposals: ps, id: "P-0001", partners: [{ id: "PRT-B", name: "Sample Builders" }, { id: "PRT-C", name: "Sample Care" }], workOrders: [], assignedTo: () => "", canApprove, today: "2027-02-01", error: "" });

describe("the Proposals page", () => {
  it("says to add a funder first when there is none", () => {
    expect(proposalsPage(view({ funders: [], records: [], counter: 0, funderCounter: 0 }))).toContain("No funders yet");
  });
  it("lists each proposal with its funder, a status in words and the next step", () => {
    const html = proposalsPage(view(sampleApproved()));
    expect(html).toContain("Water and care, Sindh");
    expect(html).toContain("Sample Foundation");
    expect(html).toContain(">Waiting for payment<");
    expect(html).toContain("Waiting for First payment");
  });
});

describe("the proposal window", () => {
  it("has the six tabs and opens on the Overview", () => {
    const html = win(sampleDraft());
    for (const t of ["Overview", "Items", "Partners", "Payments", "Progress", "Close and log"]) expect(html).toContain(`>${t}`);
    expect(html).toContain("is ready to send to the funder");
  });
  it("asks a manager for the funder's answer while it is with the funder, and tells others why they cannot", () => {
    const sent = step(step(sampleDraft(), { action: "prp-tranche-add", id: "P-0001", amount: 1, releases: [{ lineId: "L1", qty: 1 }] }).value, { action: "prp-send", id: "P-0001" }).value;
    expect(win(sent)).toContain("Funder approved");
    expect(win(sent, false)).toContain("Only a manager can record the funder's answer.");
  });
  it("offers Close (not Take out) on an approved line, and says a new line goes into an amendment", () => {
    const html = win(sampleApproved());
    expect(html).toContain("Close at 0 in an amendment");
    expect(html).toContain("goes into an amendment for the funder to approve");
  });
  it("shows the payment terms with what each releases, and the amount still to come", () => {
    const html = win(sampleApproved());
    expect(html).toContain("20 × Small Pump, 6 months of Orphan Sponsorship");
    expect(html).toContain("still to come");
  });
  it("makes a new proposal from a funder", () => {
    expect(newProposalHtml(sampleDraft(), "")).toContain("Sample Foundation (GBP)");
  });
});

describe("the funders window", () => {
  it("shows the chosen funder's price list in its currency", () => {
    const html = fundersWindowHtml(sampleDraft(), "FND-0001", [{ id: "PUMP", name: "Small Pump" }], "");
    expect(html).toContain("£150");
    expect(html).toContain("Small Pump (change its price)");
  });
});

describe("the partner's price requests", () => {
  it("say plainly they are not orders, and never show the funder's price", () => {
    const ps = step(sampleDraft(), { action: "prp-quote-ask", id: "P-0001", lineIds: ["L1"], partnerIds: ["PRT-B"] }).value;
    const html = priceRequestsCardHtml({ priceRequests: partnerRequests(ps, "PRT-B") } as never, "");
    expect(html).toContain("These are price requests, not orders. Do not start any work.");
    expect(html).not.toMatch(/150|Sample Foundation/);
  });
});

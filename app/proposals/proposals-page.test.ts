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
import { funderWindowHtml } from "./funder-window";
import { proposalsUi } from "./proposals-ui";
import { proposalsPage } from "./proposals-page";
import { newProposalHtml, proposalWindowHtml } from "./proposal-window";
import { funderReport, progressRows } from "./proposal-progress";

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

describe("funders as a list and a profile (DECISIONS 421)", () => {
  it("lists each funder on the Funders tab with its price list, proposals and people", () => {
    proposalsUi.page = "funders";
    const html = proposalsPage({ proposals: sampleApproved(), workOrders: [], logins: [{ email: "a@x.example", name: "A", role: "funder", funderId: "FND-0001" }] } as never);
    proposalsUi.page = "proposals";
    expect(html).toContain('data-prp="open-funder" data-id="FND-0001"');
    expect(html).toContain("New funder");
  });
  it("opens a funder's profile in four tabs, its price list in its currency, and offers to invite its administrator while it has none", () => {
    const html = funderWindowHtml({ proposals: sampleDraft(), id: "FND-0001", items: [{ id: "PUMP", name: "Small Pump" }], people: [], error: "" });
    for (const t of ["Details", "Price list", "Proposals", "People"]) expect(html).toContain(`>${t}`);
    expect(html).toContain("£150");
    expect(html).toContain("Small Pump (change its price)");
    expect(html).toContain('data-invite-admin="funder"');
    expect(funderWindowHtml({ proposals: sampleDraft(), id: "", items: [], people: [], error: "" })).toContain("New funder");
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

describe("progress for the funder", () => {
  it("counts each line's gifts delivered and complete, and says so in the report", () => {
    const r = step(sampleApproved(), { action: "prp-pay", id: "P-0001", date: "2027-02-03", amount: 3600 });
    const made = r.releases[0]!.lines.map((l) => ({ key: l.lineId, subscriptionId: l.subscriptionId, proposal: r.releases[0]!.extras[l.lineId]!.proposal })) as never[];
    const rows = progressRows(r.value.records[0]!, made, () => "Sample Builders", (key) => ({ delivered: key === "P-0001-L1-T1", complete: false }));
    expect(rows.map((x) => [x.item, x.delivered, x.complete, x.keys])).toEqual([["Small Pump", 1, 0, ["P-0001-L1-T1"]], ["Orphan Sponsorship", 0, 0, ["sub:P-0001-L2"]]]);
    expect(funderReport(r.value.records[0]!, "Sample Foundation", rows)).toContain("- Small Pump: agreed 40; released 20; being delivered by 1 partner; 1 of 1 gift delivered, 0 complete.");
  });
});

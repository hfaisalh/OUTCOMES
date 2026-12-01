/**
 * funder-home.test.ts
 *
 * What it does: checks a funder's screen (DECISIONS 417): approval comes first and only for those allowed, proposals show money and progress, beneficiaries are told as a donor sees them, people are shown only to its administrator, and no partner appears anywhere.
 * Who calls it: npm test. Depends on: the funder screen files and the invented sample of modules/29-proposals.
 */

import { describe, expect, it } from "vitest";
import { sampleApproved, sampleDraft, step } from "../../modules/29-proposals/sample";
import { funderSlice, type DonorFacts } from "../../modules/29-proposals/funder-view";
import type { FunderScreen } from "../shared/api";
import { funderHomeHtml } from "./funder-home";

const facts = new Map<string, DonorFacts>([["P-0001-L1-T1", { key: "P-0001-L1-T1", benefit: "Small Pump", beneficiaryFirst: "", outcomeRef: "PUMP-0007", progressText: "Being installed", percent: "50%", living: false, allocatedOn: "2027-02-10", completedOn: "", phases: [{ label: "Site survey", state: "done", when: "2027-02-12" }, { label: "Installed", state: "due", when: "2027-03-01" }] }]]);
const screen = (ps: ReturnType<typeof sampleDraft>, over: Partial<FunderScreen> = {}): FunderScreen => ({ ...funderSlice(ps, "FND-0001", [{ key: "P-0001-L1-T1", proposalId: "P-0001", lineId: "L1" }], facts)!, orgName: "Sample Charity", canApprove: true, ...over });

describe("a funder's screen", () => {
  it("puts what waits for approval first, with the changes, and Approve only for those allowed", () => {
    const sent = step(step(sampleDraft(), { action: "prp-tranche-add", id: "P-0001", amount: 1, releases: [{ lineId: "L1", qty: 1 }] }).value, { action: "prp-send", id: "P-0001" }).value;
    const html = funderHomeHtml(screen(sent), "Sample Approver", "v1");
    expect(html.indexOf("Waiting for your approval")).toBeLessThan(html.indexOf("Beneficiaries and outcomes"));
    expect(html).toContain('data-action="fnd-approve"');
    expect(funderHomeHtml(screen(sent, { canApprove: false }), "Sample Viewer", "v1")).toContain("Waiting for your organisation's approver.");
  });
  it("shows each proposal's money and progress, and each outcome as a donor sees it, with no partner", () => {
    const ps = sampleApproved();
    const html = funderHomeHtml(screen(ps), "Sample Viewer", "v1");
    expect(html).toContain("still to come");
    expect(html).toContain("PUMP-0007");
    expect(html).toContain("Site survey");
    expect(html).not.toMatch(/PRT-B|PRT-C|Sample Builders/);
  });
  it("shows the people card only to the funder's administrator", () => {
    const ps = sampleApproved();
    expect(funderHomeHtml(screen(ps), "x", "v1")).not.toContain("Your people");
    expect(funderHomeHtml(screen(ps, { people: [{ email: "a@sample.example", name: "Sample Admin", access: "admin" }] }), "x", "v1")).toContain("Your people");
  });
});

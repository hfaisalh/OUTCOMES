/**
 * arrivals-card.test.ts
 *
 * What it does: tests the "Funder payments waiting" card (DECISIONS 505) with an invented funder and payment.
 * Who calls it: vitest. Depends on: arrivals-card.ts and the sample proposals of modules/29-proposals.
 */
import { describe, expect, it } from "vitest";
import { sampleApproved } from "../../modules/29-proposals/sample";
import type { Arrival, Proposals } from "../../modules/29-proposals/types";
import type { View } from "../shared/pages";
import { arrivalWindowHtml } from "./arrival-window";
import { arrivalsCard } from "./arrivals-card";

const arrival: Arrival = { id: "9001", funderId: "FND-0001", date: "2027-01-09", amount: 3600, currency: "GBP", ref: "MWFUK-5001", payer: "Sample Foundation Finance", at: "2027-01-10T09:00:00.000Z" };
const view = (ps: Proposals): View => ({ live: true, proposals: ps }) as unknown as View;

describe("the Funder payments waiting card", () => {
  it("is not shown when nothing waits", () => {
    expect(arrivalsCard(view(sampleApproved()))).toBe("");
  });
  it("lists the payment on one line, with the suggestion in a few words and a way to open it (decision 513)", () => {
    const html = arrivalsCard(view({ ...sampleApproved(), arrivals: [arrival] }));
    expect(html).toContain("<b>Sample Foundation</b>");
    expect(html).toContain('<tr class="rowlink" data-arvwin="9001"');
    expect(html).toContain("Suggested: P-0001");
    expect(html).not.toContain("<form"); // counting it is in the window
  });
  it("says there is no proposal yet", () => {
    const ps = sampleApproved();
    expect(arrivalsCard(view({ ...ps, records: [], arrivals: [arrival] }))).toContain("No proposal yet");
  });
});

describe("the window of one waiting funder payment (decision 513)", () => {
  it("shows the payment, the suggested proposal already chosen, a suggested breakdown and the button", () => {
    const html = arrivalWindowHtml(view({ ...sampleApproved(), arrivals: [arrival] }), "9001");
    expect(html).toContain("<h2 id=\"arv-h\">Sample Foundation</h2>");
    expect(html).toContain("Sample Foundation Finance");
    expect(html).toContain('<option value="P-0001" selected>');
    expect(html).toContain('data-prp-form="arrival" data-arrival="9001"');
    expect(html).toContain("Count as its payment");
  });
  it("says there is no proposal yet, with no form, and points to Proposals", () => {
    const ps = sampleApproved();
    const html = arrivalWindowHtml(view({ ...ps, records: [], arrivals: [arrival] }), "9001");
    expect(html).toContain("No proposal for this funder yet");
    expect(html).not.toContain("<form");
    expect(html).toContain('data-page="proposals"');
  });
  it("is nothing once the payment no longer waits, so the window closes by itself", () => {
    expect(arrivalWindowHtml(view(sampleApproved()), "9001")).toBe("");
  });
});

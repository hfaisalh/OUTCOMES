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
import { arrivalsCard } from "./arrivals-card";

const arrival: Arrival = { id: "9001", funderId: "FND-0001", date: "2027-01-09", amount: 3600, currency: "GBP", ref: "MWFUK-5001", payer: "Sample Foundation Finance", at: "2027-01-10T09:00:00.000Z" };
const view = (ps: Proposals): View => ({ live: true, proposals: ps }) as unknown as View;

describe("the Funder payments waiting card", () => {
  it("is not shown when nothing waits", () => {
    expect(arrivalsCard(view(sampleApproved()))).toBe("");
  });
  it("shows the payment, the suggested proposal already chosen, and the button", () => {
    const html = arrivalsCard(view({ ...sampleApproved(), arrivals: [arrival] }));
    expect(html).toContain("<b>Sample Foundation</b>");
    expect(html).toContain("from Sample Foundation Finance");
    expect(html).toContain('<option value="P-0001" selected>');
    expect(html).toContain('data-prp-form="arrival" data-arrival="9001"');
    expect(html).toContain("Count as its payment");
  });
  it("says there is no proposal yet, with no button", () => {
    const ps = sampleApproved();
    const html = arrivalsCard(view({ ...ps, records: [], arrivals: [arrival] }));
    expect(html).toContain("No proposal for this funder yet");
    expect(html).not.toContain("<form");
  });
});

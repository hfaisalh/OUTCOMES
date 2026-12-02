/**
 * super-screens.test.ts
 *
 * What it does: tests the two screens of super partners (DECISIONS 436), with invented organisations and gifts: the "Sent to you" card of a super partner, and the Links tab of the platform console.
 * Who calls it: vitest. Depends on: incoming-card.ts, app/platform/links-page.ts and platform-page.ts.
 */

import { describe, expect, it } from "vitest";
import { linksHtml, noLinksUi } from "../platform/links-page";
import { noPlatformUi, platformPage } from "../platform/platform-page";
import { incomingCard } from "./incoming-card";

const gift = (over = {}) => ({ key: "a1", itemId: "PUMP", itemName: "Small Pump", units: 2, recurring: false, payments: 1, tribute: "For an invented well", projectName: "", state: "waiting" as const, ...over });
const batch = (gifts = [gift()]) => ({ link: "L1", from: "Alpha Trust", batch: 3, gifts });

describe("the Sent to you card", () => {
  it("shows nothing when nothing is waiting, and the last answer when there is one", () => {
    expect(incomingCard([], "")).toBe("");
    expect(incomingCard([batch([gift({ state: "confirmed" })])], "")).toBe("");
    expect(incomingCard([], "Accepted. 1 work order added to Gifts.")).toContain('role="status">Accepted. 1 work order added to Gifts.');
  });
  it("lists each waiting gift with what is needed to deliver it, and one main action a batch", () => {
    const html = incomingCard([batch([gift(), gift({ key: "sub:S1", itemName: "Orphan Sponsorship", units: 1, recurring: true, payments: 2, tribute: "" }), gift({ key: "a9", state: "rejected" })])], "");
    expect(html).toContain("Batch 3 from Alpha Trust");
    expect(html).toContain("2 gifts waiting");
    expect(html).toContain("For an invented well");
    expect(html).toContain("Recurring, 2 payments so far");
    expect(html).toContain('class="primary" data-sup="accept" data-sup-link="L1" data-batch="3">Accept all 2</button>');
    expect(html).toContain("You never see their donors.");
  });
  it("asks for the reason in the card when a batch cannot be taken", () => {
    const html = incomingCard([batch()], "");
    expect(html).toContain('id="sup-refuse-L1-3" hidden');
    expect(html).toContain("so Alpha Trust can choose someone else");
    expect(html).toContain('data-sup="refuse" data-sup-link="L1"');
  });
});

describe("the Links tab of the platform console", () => {
  const data = { orgs: [{ id: "alpha", name: "Alpha Trust", partners: [{ id: "p1", name: "Beta Relief" }] }, { id: "beta", name: "Beta Relief Org", partners: [] }], links: [{ id: "L1", upOrg: "alpha", partnerId: "p1", downOrg: "beta", funderId: "FND-0001", seePartners: false, at: "2026-12-02T10:00:00Z", by: "Pat (platform)" }] };
  it("is a tab of the console", () => {
    expect(platformPage({ ...noPlatformUi(), loaded: true })).toContain('data-plat="tab" data-tab="links"');
    expect(platformPage({ ...noPlatformUi(), tab: "links" })).toContain("Loading the links.");
  });
  it("lists each link in words, with its one switch off unless set, and a way to remove it", () => {
    const html = linksHtml({ ...noLinksUi(), loaded: true, data });
    expect(html).toContain("<b>Alpha Trust</b></th><td>Beta Relief</td><td><b>Beta Relief Org</b>");
    expect(html).toMatch(/aria-label="Sees the super partner&#39;s own partners"[^>]*data-link-see="L1"|data-link-see="L1"/);
    expect(html).not.toMatch(/checked[^>]*data-link-see="L1"/);
    expect(html).toContain('data-link="remove" data-id="L1"');
    expect(html).toContain("It never sees the donors.");
  });
  it("offers the partners of the organisation chosen first, and never that organisation as its own super partner", () => {
    const html = linksHtml({ ...noLinksUi(), loaded: true, data, upOrg: "alpha" });
    expect(html).toContain('<option value="p1">Beta Relief</option>');
    expect(html).toMatch(/id="lk-down">[^]*<option value="beta">Beta Relief Org<\/option>/);
    expect(html).not.toMatch(/id="lk-down">[^]*<option value="alpha"/);
    expect(linksHtml({ ...noLinksUi(), loaded: true, data })).toContain('id="lk-partner" disabled');
  });
});

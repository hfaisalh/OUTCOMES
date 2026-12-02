/**
 * super-screens.test.ts
 *
 * What it does: tests the screens of super partners (DECISIONS 436, 437), with invented organisations and gifts: the "Sent to you" card, a request to be a super partner, the block on a partner's profile, and the Links tab of the platform console.
 * Who calls it: vitest. Depends on: incoming-card.ts, app/platform/links-page.ts and platform-page.ts.
 */

import { describe, expect, it } from "vitest";
import { linksHtml, noLinksUi } from "../platform/links-page";
import { noPlatformUi, platformPage } from "../platform/platform-page";
import { incomingCard } from "./incoming-card";
import { superBlock } from "./partner-block";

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
    expect(html).toContain('class="primary" data-sup="accept" data-sup-link="L1" data-batch="3">Delegate all 2</button>');
    expect(html).toContain("To deliver a batch yourselves, accept it in your partner view.");
    expect(html).toContain("You never see their donors.");
  });
  it("asks for the reason in the card when a batch cannot be taken", () => {
    const html = incomingCard([batch()], "");
    expect(html).toContain('id="sup-refuse-L1-3" hidden');
    expect(html).toContain("so Alpha Trust can choose someone else");
    expect(html).toContain('data-sup="refuse" data-sup-link="L1"');
  });
});

describe("a request to be a super partner (decision 437)", () => {
  it("is shown to the organisation asked, with Accept and Decline, even when no gift is waiting", () => {
    const html = incomingCard([], "", [{ id: "L2", from: "Alpha Trust" }]);
    expect(html).toContain("Alpha Trust asks to fund you as its super partner");
    expect(html).toContain('data-sup="link-accept" data-id="L2"');
    expect(html).toContain('data-sup="link-decline" data-id="L2"');
  });
});

describe("the Super partner block on a partner's profile (decision 437)", () => {
  it("offers both ways for an ordinary partner, and the first only when it has an administrator to run its organisation", () => {
    const html = superBlock({ partners: [], requests: [] }, "p1", true);
    expect(html).toContain('data-sup-org="make" data-partner="p1">Give it its own organisation</button>');
    expect(html).toContain('id="sup-code-p1"');
    expect(html).toContain('data-sup-org="request" data-partner="p1"');
    expect(superBlock(undefined, "p1", false)).toMatch(/data-sup-org="make" data-partner="p1" disabled/);
  });
  it("says in words when it was asked, and when it is a super partner, with no button left", () => {
    expect(superBlock({ partners: [{ partnerId: "p1", org: "beta", name: "Beta Relief", pending: true }], requests: [] }, "p1", true)).toContain("It is a super partner once its administrator accepts.");
    const on = superBlock({ partners: [{ partnerId: "p1", org: "beta", name: "Beta Relief", pending: false }], requests: [] }, "p1", true);
    expect(on).toContain('<span class="pill blue">Super partner</span>');
    expect(on).toContain("deliver the work itself or to delegate it");
    expect(on).not.toContain("data-sup-org");
  });
});

describe("the Links tab of the platform console", () => {
  const data = { orgs: [{ id: "alpha", name: "Alpha Trust", partners: [{ id: "p1", name: "Beta Relief" }] }, { id: "beta", name: "Beta Relief Org", partners: [] }], links: [{ id: "L1", upOrg: "alpha", partnerId: "p1", downOrg: "beta", funderId: "FND-0001", seePartners: false, at: "2026-12-02T10:00:00Z", by: "Ada" }, { id: "L2", upOrg: "beta", partnerId: "p7", downOrg: "alpha2", funderId: "", status: "pending" as const, seePartners: false, at: "2026-12-02T11:00:00Z", by: "Bea" }] };
  it("is a tab of the console", () => {
    expect(platformPage({ ...noPlatformUi(), loaded: true })).toContain('data-plat="tab" data-tab="links"');
    expect(platformPage({ ...noPlatformUi(), tab: "links" })).toContain("Loading the links.");
  });
  it("lists every link in words, marks one only asked for, and is a monitor: it removes and switches, and makes none", () => {
    const html = linksHtml({ ...noLinksUi(), loaded: true, data });
    expect(html).toContain("<b>Alpha Trust</b></th><td>Beta Relief</td><td><b>Beta Relief Org</b>");
    expect(html).toContain("Asked, not accepted yet");
    expect(html).not.toMatch(/checked[^>]*data-link-see="L1"/);
    expect(html).toContain('data-link="remove" data-id="L1"');
    expect(html).not.toContain('data-link="add"');
    expect(html).toContain("An organisation makes the link from the partner's profile");
  });
});

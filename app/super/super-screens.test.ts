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
import { NEW_PARTNER, superPopup, superSwitch } from "./partner-block";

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

describe("the Super partner switch in a partner's window, and its popup (decisions 437, 444)", () => {
  const asked = { partners: [{ partnerId: "p1", org: "beta", name: "Beta Relief", pending: true }], requests: [] };
  const approved = { partners: [{ partnerId: "p1", org: "beta", name: "Beta Relief", pending: false }], requests: [] };
  it("is off for an ordinary partner, and opens the popup that offers both ways", () => {
    const sw = superSwitch({ partners: [], requests: [] }, "p1");
    expect(sw).toContain('role="switch"');
    expect(sw).toContain('data-sup-org="open" data-partner="p1"');
    expect(sw).not.toContain(" checked");
    const pop = superPopup({ partners: [], requests: [] }, "p1", ["Bea Baker"]);
    expect(pop).toContain('<dialog class="sup-pop" id="sup-pop-p1"');
    expect(pop).toContain('data-sup-org="make" data-partner="p1">Give it its own organisation</button>');
    expect(pop).toContain('id="sup-code-p1"');
    expect(pop).toContain('data-sup-org="request" data-partner="p1"');
    // Its own organisation is named there, and run by the partner's administrator, so no person is asked for.
    expect(pop).toContain('id="sup-oname-p1"');
    expect(pop).toContain("Run by its administrator: <b>Bea Baker</b>");
    expect(pop).not.toContain('id="sup-aemail-p1"');
  });
  it("asks for the person who will run the organisation when the partner has no administrator yet (decision 445)", () => {
    const pop = superPopup(undefined, "p1", []);
    for (const id of ["sup-aname-p1", "sup-aemail-p1", "sup-apass-p1"]) expect(pop).toContain(`id="${id}"`);
    expect(pop).toContain('type="password" autocomplete="new-password"');
    expect(pop).not.toMatch(/data-sup-org="make"[^>]*disabled/);
  });
  it("is on a new partner too, where the popup's buttons save the partner first (decision 445)", () => {
    expect(superSwitch(undefined, NEW_PARTNER)).toContain('data-sup-org="open" data-partner="new"');
    const pop = superPopup(undefined, NEW_PARTNER, []);
    expect(pop).toContain(">Save the partner and give it its own organisation</button>");
    expect(pop).toContain(">Save the partner and ask it to accept</button>");
  });
  it("is on and orange, in words Pending approval, while the organisation asked has not accepted", () => {
    const sw = superSwitch(asked, "p1");
    expect(sw).toContain('class="sup-sw pending"');
    expect(sw).toContain("Pending approval: Beta Relief");
    expect(sw).toMatch(/checked disabled/);
    // Withdraw is beside it, and asks first (decision 446).
    expect(sw).toContain('data-sup-org="withdraw-open" data-partner="p1"');
    const sure = superPopup(asked, "p1", []);
    expect(sure).toContain("Withdraw the request?");
    expect(sure).toContain('data-sup-org="withdraw" data-partner="p1">Yes, withdraw</button>');
    expect(sure).toContain(">Keep it</button>");
  });
  it("is on and green, in words Approved, once it is a super partner, with no popup and nothing left to press", () => {
    const sw = superSwitch(approved, "p1");
    expect(sw).toContain('class="sup-sw approved"');
    expect(sw).toContain("Approved: Beta Relief");
    expect(sw).not.toContain("data-sup-org");
    expect(superPopup(approved, "p1", [])).toBe("");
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

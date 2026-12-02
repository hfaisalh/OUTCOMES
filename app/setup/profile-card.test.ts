/**
 * profile-card.test.ts
 *
 * What it does: tests the Profile card of the Organisation page and the first step of the setup guide (DECISIONS 452), with an invented organisation.
 * Who calls it: vitest. Depends on: profile-card.ts, organisation-page.ts and app/home/setup-steps.ts.
 */
import { describe, expect, it } from "vitest";
import { guideSteps } from "../home/setup-steps";
import type { View } from "../shared/pages";
import { profileCard } from "./profile-card";

const view = (over: Partial<View> = {}): View => ({ live: true, workOrders: [], frameworks: [], giftProjects: [], projects: [], orgName: "Sample Relief", orgProfile: {}, ...over }) as unknown as View;
const full = { country: "United Kingdom", currency: "GBP", legalName: "Sample Relief Trust", logo: "data:image/png;base64,AAAA" };

describe("the Profile card", () => {
  it("shows the saved details, marks the needed fields, and says what is still needed", () => {
    const html = profileCard(view());
    expect(html).toContain('id="op-name" type="text" value="Sample Relief"');
    expect(html).toContain("Still needed: country, main currency");
    expect(html.match(/aria-required="true"/g)?.length).toBe(3);
    expect(html).toContain("No logo");
    expect(html).toContain('data-profile="save"');
  });
  it("says Complete and shows the logo once the needed details are there", () => {
    const html = profileCard(view({ orgProfile: full }));
    expect(html).toContain('<span class="pill ready">Complete</span>');
    expect(html).toContain('<img src="data:image/png;base64,AAAA" alt="Logo of Sample Relief">');
    expect(html).toContain('value="Sample Relief Trust"');
  });
  it("is not shown in the demo, where nothing is saved", () => {
    expect(profileCard(view({ live: false }))).toBe("");
  });
});

describe("the first step of the setup guide", () => {
  it("is the organisation's profile, ticked when the name, country and currency are there", () => {
    const first = (v: View) => guideSteps(v)[0];
    expect(first(view())).toMatchObject({ id: "profile", done: false, page: "settings", found: "Still needed: country, main currency." });
    expect(first(view({ orgProfile: full }))).toMatchObject({ id: "profile", done: true, found: "Sample Relief, United Kingdom, working in GBP." });
    expect(guideSteps(view({ live: false })).map((s) => s.id)).not.toContain("profile");
  });
});

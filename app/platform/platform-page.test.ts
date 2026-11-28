/** platform-page.test.ts: the platform console, with invented organisations (decision 336). */
import { describe, expect, it } from "vitest";
import { noPlatformUi, platformPage } from "./platform-page";

const org = (over = {}) => ({ id: "alpha", name: "Alpha Trust", kind: "production" as const, gifts: 12, users: 3, partners: 2, features: { home: true, partnerDashboard: false, automation: true }, lastPickup: "", ...over });

describe("the platform console", () => {
  it("lists each organisation with its counts, its kind in words, a feature switch for each feature, and a button to open it", () => {
    const html = platformPage({ ...noPlatformUi(), loaded: true, orgs: [org(), org({ id: "beta-test", name: "Beta", kind: "test" })] });
    expect(html).toContain("<h1>Platform settings</h1>");
    expect(html).toContain("Alpha Trust");
    expect(html).toContain('<span class="pill review">Test</span>');
    expect(html).toContain('data-pf-feature="alpha|home"');
    expect(html).toMatch(/checked[^>]*data-pf-feature="alpha\\|home"/);
    expect(html).toContain('data-action="switch-org" data-org="beta-test"');
    expect(html).toContain("shows no gifts, beneficiaries or donors");
  });
  it("says it is loading, then calm when there are none, and shows the form only when asked", () => {
    expect(platformPage(noPlatformUi())).toContain("Loading the organisations.");
    expect(platformPage({ ...noPlatformUi(), loaded: true })).toContain("No organisation yet.");
    expect(platformPage({ ...noPlatformUi(), loaded: true })).not.toContain("pf-form");
    expect(platformPage({ ...noPlatformUi(), loaded: true, creating: true })).toContain('data-pf="create"');
  });
  it("escapes names and shows an error in words", () => {
    const html = platformPage({ ...noPlatformUi(), loaded: true, orgs: [org({ name: "<b>x</b>" })], error: "That short code is already used." });
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).toContain("That short code is already used.");
  });
});

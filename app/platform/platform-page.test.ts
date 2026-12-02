/** platform-page.test.ts: the platform console, with invented organisations (decisions 336, 337). */
import { describe, expect, it } from "vitest";
import { noPlatformUi, platformPage } from "./platform-page";

const org = (over = {}) => ({ id: "alpha", name: "Alpha Trust", kind: "production" as const, gifts: 12, users: 3, partners: 2, features: { home: true, partnerDashboard: false, automation: true }, lastPickup: "2026-11-27T03:00:00Z", lastRun: "", ...over });
const loaded = (over = {}) => ({ ...noPlatformUi(), loaded: true, ...over });

describe("the platform console", () => {
  it("lists each organisation with its counts, kind in words, last pick-up and run, and buttons to see details and to open it", () => {
    const html = platformPage(loaded({ orgs: [org(), org({ id: "beta-test", name: "Beta", kind: "test" })] }));
    expect(html).toContain("<h1>Platform settings</h1>");
    expect(html).toContain("Alpha Trust");
    expect(html).toContain('<span class="pill review">Sandbox</span>');
    expect(html).toContain("Last CRM pick-up");
    expect(html).toContain('<span class="muted">Never</span>'); // the automatic run has not happened
    expect(html).toContain('data-plat="details" data-org="alpha"');
    expect(html).toContain('data-action="switch-org" data-org="beta-test"');
    expect(html).toContain("shows no gifts, beneficiaries or donors");
  });
  it("shows the name once when it is the same as the short code", () => {
    const html = platformPage(loaded({ orgs: [org({ id: "mwf", name: "mwf" })] }));
    expect(html.match(/>mwf</g)?.length).toBe(1);
  });
  it("opens one organisation's details: its people, name and kind, and every feature switch with its name beside it", () => {
    const html = platformPage(loaded({ orgs: [org()], detail: { id: "alpha", loaded: true, people: [{ email: "ada@alpha.org", name: "Ada", role: "admin" }] } }));
    expect(html).toContain("People with an account");
    expect(html).toContain("ada@alpha.org");
    expect(html).toContain("Home and the setup guide"); // the name is shown, not only a switch
    expect(html).toContain('data-plat-feature="alpha|home"');
    expect(html).toMatch(/checked[^>]*data-plat-feature="alpha\|home"/);
    expect(html).toContain('id="plat-dkind"');
    expect(html).toContain("Sample data can only be loaded in a sandbox.");
    expect(html).not.toMatch(/hash/i);
  });
  it("shows the platform administrators and the platform's own activity", () => {
    const html = platformPage(loaded({ tab: "activity", admins: [{ email: "pat@platform.org", name: "Pat" }], log: [{ at: "2026-11-28T10:00:00Z", by: "Pat (platform)", action: "platform-feature", org: "alpha", note: "alpha: Feature automation switched off" }] }));
    expect(html).toContain("pat@platform.org");
    expect(html).toContain("Pat (platform)");
    expect(html).toContain("alpha: Feature automation switched off");
    expect(html).toContain("create-account command");
    expect(platformPage(loaded())).not.toContain("Platform activity"); // the Organisations tab ends at the organisations (decision 429)
  });
  it("says it is loading, then calm when there are none, and shows the form only when asked", () => {
    expect(platformPage(noPlatformUi())).toContain("Loading the organisations.");
    expect(platformPage(loaded())).toContain("No organisation yet.");
    expect(platformPage(loaded())).not.toContain("pf-form");
    expect(platformPage(loaded({ creating: true }))).toContain('data-plat="create"');
  });
  it("escapes names and shows an error in words", () => {
    const html = platformPage(loaded({ orgs: [org({ name: "<b>x</b>" })], error: "That short code is already used." }));
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).toContain("That short code is already used.");
  });
});

describe("the console keeps to its own marks (decision 376)", () => {
  it("uses no mark of the partner window, so one press does one thing", () => {
    const html = platformPage(loaded({ creating: true }));
    expect(html).toContain('data-plat="create"');
    expect(html).not.toMatch(/data-pf[=-]/);
    expect(html).not.toMatch(/id="pf-(id|name|kind|aname|aemail|apass|dname|dkind)"/);
  });
});

describe("the invitation for a new organisation's administrator (decision 377)", () => {
  it("is shown with its own buttons and never holds the password", () => {
    const html = platformPage(loaded({ invite: { name: "Sample Tester", email: "tester@example.org" } }));
    expect(html).toContain("Sample Tester was added");
    expect(html).toContain("No email has been sent.");
    expect(html).toContain('data-plat="invite-copy"');
    expect(html).not.toContain('data-user="invite');
  });
  it("offers to make a test world, and shows each step as it finishes (decision 438)", () => {
    expect(platformPage(loaded())).toContain('data-plat="world"');
    const busy = platformPage(loaded({ worldBusy: true, world: ["Funding sandbox made.", "Its gifts were taken through."] }));
    expect(busy).toMatch(/data-plat="world" disabled[^>]*>Making the test world/);
    expect(busy).toContain("<li>Funding sandbox made.</li><li>Its gifts were taken through.</li>");
  });
});

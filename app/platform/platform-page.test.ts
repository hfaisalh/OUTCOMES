/** platform-page.test.ts: the platform console, with invented organisations (decisions 336, 337). */
import { describe, expect, it } from "vitest";
import { orgWindowHtml } from "./org-window";
import { noPlatformUi, platformPage as listPage, type PlatformUi } from "./platform-page";

// The screen as a person sees it: the list, with the open organisation's window over it (decision 511).
const platformPage = (ui: PlatformUi): string => { const o = ui.detail ? ui.orgs.find((x) => x.id === ui.detail?.id) : undefined; return listPage(ui) + (o && ui.detail ? orgWindowHtml(o, ui.detail, ui.message, ui.error) : ""); };

const org = (over = {}) => ({ id: "alpha", name: "Alpha Trust", kind: "production" as const, gifts: 12, users: 3, partners: 2, features: { home: true, partnerDashboard: false, automation: true }, lastPickup: "2026-11-27T03:00:00Z", lastRun: "", ...over });
const loaded = (over = {}) => ({ ...noPlatformUi(), loaded: true, ...over });

describe("the platform console", () => {
  it("lists each organisation with its counts, kind in words, last pick-up and run, and buttons to see details and to open it", () => {
    const html = platformPage(loaded({ orgs: [org(), org({ id: "beta-test", name: "Beta", kind: "test" })] }));
    expect(html).toContain("<h1>Platform settings</h1>");
    expect(html).toContain("Alpha Trust");
    expect(html).toContain('<span class="pill review">Sandbox</span>');
    expect(html).not.toContain("Last CRM pick-up"); // in the organisation's window, so the list fits its width (decision 511)
    expect(html.match(/<table/g)?.length).toBe(1); // one table of organisations, figures and all (decision 441)
    expect(html).toContain('<span class="pill ready">Live</span>'); // the three states are Sandbox, Stage and Live (DECISIONS 469)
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
    expect(html).toContain('data-wtab="org:people">People <span class="muted" data-wcount="org:people">(1)</span>'); // the people have their own tab (decision 511)
    expect(listPage(loaded({ orgs: [org()], detail: { id: "alpha", loaded: true, people: [] } }))).not.toContain("plat-dname"); // the details are in the window, not under the table
    expect(html).toContain("ada@alpha.org");
    expect(html).toContain("Home and the setup guide"); // the name is shown, not only a switch
    expect(html).toContain('data-plat-feature="alpha|home"');
    expect(html).toMatch(/checked[^>]*data-plat-feature="alpha\|home"/);
    expect(html).toContain('id="plat-dkind"');
    expect(html).toContain("Live: real data, in use. It can be moved back to Stage."); // the kind is explained in words (DECISIONS 469)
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
  it("lets a sandbox be deleted with its short code typed again, a test world in one step, and never a production organisation (decision 440)", () => {
    const sandbox = platformPage(loaded({ orgs: [org({ id: "world1", name: "Test world 1: Funding organisation", kind: "test", linked: [{ id: "sample-care-partners", name: "Test world 1: Sample Care Partners (super partner)" }] })], detail: { id: "world1", loaded: true, people: [] } }));
    expect(sandbox).toContain("Delete this sandbox");
    expect(sandbox).toContain('id="plat-del"');
    expect(sandbox).toContain('data-plat="delete" data-org="world1"');
    expect(sandbox).toContain('id="plat-del-linked" checked');
    expect(sandbox).toContain("Test world 1: Sample Care Partners (super partner)");
    const live = platformPage(loaded({ orgs: [org()], detail: { id: "alpha", loaded: true, people: [] } }));
    expect(live).toContain("A Live organisation holds real data, so it cannot be deleted here.");
    expect(live).not.toContain('data-plat="delete"');
  });
  it("shows each organisation's figures in the same row as its buttons, and its last automatic run in its details (decision 441)", () => {
    const m = { gifts: 32, recurring: 20, assigned: 25, complete: 3, partners: 6, activePartners: 5, served: 83, funders: 2, proposals: 4, people: { organisation: 1, partner: 6, funder: 6 }, lastSignIn: "2026-12-01T21:29:00Z" };
    const html = platformPage(loaded({ orgs: [org({ metrics: m })], detail: { id: "alpha", loaded: true, people: [] } }));
    expect(html).toContain('<td>32</td><td>78%</td><td>9%</td><td>5 of 6</td><td title="1 staff, 6 partner, 6 funder">13</td><td><span title="01/12/26 21:29">01/12/26</span></td>'); // one line a row: the rest is in the window (decision 511)
    expect(html).toContain("<span>Beneficiaries</span><b>83</b>");
    expect(html).toContain("<span>Last automatic run</span>");
    expect(html).toContain("The totals leave sandboxes out.");
  });
});

describe("a refused delete", () => {
  it("says why beside the Delete button, where the person is looking", () => {
    const org = { id: "world1", name: "Test world 1", kind: "test", gifts: 0, users: 0, partners: 0, features: {}, lastPickup: "", lastRun: "" };
    const html = platformPage({ ...noPlatformUi(), loaded: true, orgs: [org] as never, detail: { id: "world1", loaded: true, people: [], delError: "Type the short code (world1) to confirm." } });
    expect(html.slice(html.indexOf("Delete this sandbox"))).toContain("Type the short code (world1) to confirm.");
  });
});

describe("making an organisation", () => {
  it("opens its form above the list, beside the button, not below the table", () => {
    const html = platformPage({ ...noPlatformUi(), loaded: true, creating: true, orgs: [{ id: "a", name: "A", kind: "test", gifts: 0, users: 0, partners: 0, features: {}, lastPickup: "", lastRun: "" }] as never });
    expect(html.indexOf('data-plat="create-form"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-plat="create-form"')).toBeLessThan(html.indexOf("pf-table"));
  });
});

describe("the kind filter on the Organisations list (decision 447)", () => {
  const o = (id: string, kind: string) => ({ id, name: id, kind, gifts: 0, users: 0, partners: 0, features: {}, lastPickup: "", lastRun: "" });
  const orgs = [o("live-one", "production"), o("box-one", "test"), o("box-two", "test")] as never;
  const rows = (html: string): number => (html.match(/data-plat="details"/g) ?? []).length;
  it("shows all, with the count of each kind on its button", () => {
    const html = platformPage({ ...noPlatformUi(), loaded: true, orgs });
    expect(rows(html)).toBe(3);
    expect(html).toContain('data-kind="production">Live <span class="muted">1</span>');
    expect(html).toContain('data-kind="stage">Stage <span class="muted">0</span>'); // a third state (DECISIONS 469)
    expect(html).toContain('data-kind="test">Sandbox <span class="muted">2</span>');
  });
  it("shows production only, or sandboxes only", () => {
    expect(rows(platformPage({ ...noPlatformUi(), loaded: true, orgs, kind: "production" }))).toBe(1);
    const boxes = platformPage({ ...noPlatformUi(), loaded: true, orgs, kind: "test" });
    expect(rows(boxes)).toBe(2);
    expect(boxes).not.toContain('data-org="live-one"');
  });
});

describe("the short code stays out of sight (decision 448)", () => {
  const org = { id: "awt", name: "Alpha Welfare Trust", kind: "test", gifts: 0, users: 0, partners: 0, features: {}, lastPickup: "", lastRun: "" };
  it("is not in the list, is not asked for when making an organisation, and deleting asks for the word DELETE", () => {
    const list = platformPage({ ...noPlatformUi(), loaded: true, creating: true, orgs: [org] as never });
    expect(list.slice(list.indexOf("pf-table"))).not.toContain(">awt<");
    expect(list).not.toContain('id="plat-id"');
    const open = platformPage({ ...noPlatformUi(), loaded: true, orgs: [org] as never, detail: { id: "awt", loaded: true, people: [] } });
    expect(open).toContain("Type <b>DELETE</b> to confirm");
    expect(open).toContain("Organisation code: <b>awt</b>"); // kept in the details only, for linking a super partner
  });
});

describe("the three states of an organisation (decision 469)", () => {
  const stage = org({ id: "alpha", kind: "stage" });
  it("marks a Stage in the list and offers it in the filter", () => {
    const html = platformPage(loaded({ orgs: [stage] }));
    expect(html).toContain('<span class="pill stage">Stage</span>');
    expect(html).toContain('data-kind="stage">Stage <span class="muted">1</span>');
  });
  it("offers Make this stage live in a Stage's details, asks first, and only the Yes button does it", () => {
    const open = platformPage(loaded({ orgs: [stage], detail: { id: "alpha", loaded: true, people: [] } }));
    expect(open).toContain('data-plat="go-live"');
    expect(open).not.toContain('data-plat="go-live-yes"');
    const asking = platformPage(loaded({ orgs: [stage], detail: { id: "alpha", loaded: true, people: [], goLive: true } }));
    expect(asking).toContain('data-plat="go-live-yes"');
    expect(asking).toContain("with everything in it?");
  });
  it("never offers a sandbox another kind, or a Stage the Live kind in its list", () => {
    // With nothing to choose, the kind is said in words and no list is drawn.
    const sandbox = platformPage(loaded({ orgs: [org({ id: "alpha", kind: "test" })], detail: { id: "alpha", loaded: true, people: [] } }));
    expect(sandbox).not.toContain('<select id="plat-dkind">');
    expect(sandbox).toContain('<input type="hidden" id="plat-dkind" value="test">');
    expect(sandbox).not.toContain('data-plat="go-live"');
    const st = platformPage(loaded({ orgs: [stage], detail: { id: "alpha", loaded: true, people: [] } }));
    expect(st).not.toContain('<select id="plat-dkind">');
    // A Live organisation may be moved back to Stage, so it has the list.
    const live = platformPage(loaded({ orgs: [org()], detail: { id: "alpha", loaded: true, people: [] } }));
    expect(live.match(/<select id="plat-dkind">(.*?)<\/select>/s)?.[1]).toMatch(/Live.*Stage|Stage.*Live/s);
  });
  it("starts a new organisation as a Stage unless another kind is chosen", () => {
    expect(platformPage(loaded({ orgs: [], creating: true } as never))).toMatch(/<option value="stage" selected>Stage/);
  });
});

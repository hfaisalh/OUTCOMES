/** users-page.test.ts: the Users page and the password screen, with invented people (decision 338). */
import { describe, expect, it } from "vitest";
import { passwordHtml } from "./password-screen";
import { noUsersUi, usersPage } from "./users-page";
import type { View } from "../shared/pages";

const view = (over: Partial<View> = {}): View => ({ live: true, projects: [{ id: "p1", name: "Alpha Trust" } as never], logins: [
  { email: "ada@a.org", name: "Ada", role: "admin", active: true, lastSignIn: "2026-11-28T09:00:00Z" },
  { email: "ben@a.org", name: "Ben", role: "agent", active: false, mustChange: true },
  { email: "pia@a.org", name: "Pia", role: "partner", partnerId: "p1", active: true },
], ...over }) as unknown as View;

describe("the Users page", () => {
  const html = usersPage(view(), noUsersUi(), "ada@a.org");
  it("puts each type in its own tab, with one simple row a person (DECISIONS 421)", () => {
    expect(html).toContain("<h1>Users</h1>");
    expect(html).toMatch(/data-tab="organisation">Organisation <span class="muted">\(2\)/);
    expect(html).toMatch(/data-tab="partner">Partners <span class="muted">\(1\)/);
    expect(html).toContain("<th>Name</th><th>Email</th><th>Role</th><th>Organisation</th><th>Status</th><th>Last sign-in</th>");
    expect(html).toContain('<span class="pill ready">Active</span>');
    expect(html).toContain('<span class="pill review">Paused</span>');
    expect(html).toContain("No password chosen yet");
    expect(html).toContain("28/11/26");
    expect(html).not.toContain("Pia"); // a partner's person is on the Partners tab
    const partners = usersPage(view(), { ...noUsersUi(), tab: "partner" }, "ada@a.org");
    expect(partners).toContain("Alpha Trust");
    expect(partners).toContain('<option value="admin" selected');
  });
  it("labels each square button for a hover and a screen reader, and asks before a delete", () => {
    expect(html).toContain('title="Resume: they can sign in again" aria-label="Resume: they can sign in again" data-on="0"');
    expect(html).toContain('aria-label="Reset password: set a temporary one"');
    expect(html).toContain('aria-label="Delete this person"');
  });
  it("gives you no buttons on your own account, so you cannot switch yourself off", () => {
    expect(html.match(/data-email="ada@a\.org"/g)?.length).toBe(1); // only the Access button, which shows your own access and changes nothing (decision 431)
    expect(html).toContain('data-user="access" data-email="ada@a.org"');
    expect(html).not.toContain('data-user-role="ada@a.org"');
    expect(html).toContain('<span class="muted">You</span>');
  });
  it("never shows a password or a hash, and shows the add form and the temporary password box only when asked", () => {
    expect(html).not.toMatch(/hash|scrypt/i);
    expect(html).not.toContain('id="us-pass"');
    expect(usersPage(view(), { ...noUsersUi(), adding: true }, "ada@a.org")).toContain('id="us-pass"');
    expect(usersPage(view(), { ...noUsersUi(), resetFor: "ben@a.org" }, "ada@a.org")).toContain('id="us-temp"');
  });
  it("is calm with no one, escapes names and says an error in words", () => {
    expect(usersPage(view({ logins: [] }), noUsersUi(), "")).toContain("No one has an account here yet.");
    expect(usersPage(view({ logins: [{ email: "x@a.org", name: "<b>x</b>", role: "agent" }] }), noUsersUi(), "")).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(usersPage(view(), { ...noUsersUi(), error: "An organisation needs at least one active administrator." }, "ada@a.org")).toContain("at least one active administrator");
  });
});

describe("the password screen", () => {
  it("says why when it is forced, offers no way out, and states the rule", () => {
    const html = passwordHtml("Tim", true, "");
    expect(html).toContain("Choose your own password");
    expect(html).toContain("set for you by someone else");
    expect(html).toContain("12 or more characters");
    expect(html).not.toContain('data-pw="cancel"');
  });
  it("lets a person who is not forced cancel, and shows an error safely", () => {
    const html = passwordHtml("Tim", false, "The current password is not right.");
    expect(html).toContain("Change your password");
    expect(html).toContain('data-pw="cancel"');
    expect(html).toContain("The current password is not right.");
    expect(passwordHtml("<b>x</b>", true, "")).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});

describe("roles on the Users page (decision 430)", () => {
  const privileges = { platform: {}, org: { added: { organisation: [{ id: "o-finance", name: "Finance reviewer" }] }, roles: { organisation: { "o-finance": ["outcomes.dashboards"] } } } };
  it("offers the roles this organisation added when a role is chosen, and names a person's added role", () => {
    const html = usersPage(view({ privileges, logins: [{ email: "ada@a.org", name: "Ada", role: "admin" }, { email: "fin@a.org", name: "Fin", role: "o-finance" }] } as never), noUsersUi(), "ada@a.org");
    expect(html).toContain('<option value="o-finance" selected title="See the Dashboard.">Finance reviewer</option>');
    expect(html).toContain('data-tab="roles">Roles</button>');
  });
  it("opens the organisation's roles in the Roles tab, and shows no Roles tab when the roles were not sent", () => {
    const html = usersPage(view({ privileges } as never), { ...noUsersUi(), tab: "roles" }, "ada@a.org");
    expect(html).toMatch(/aria-selected="true"[^>]*data-tab="roles"/);
    expect(html).not.toContain("<th>Email</th>");
    expect(usersPage(view(), noUsersUi(), "ada@a.org")).not.toContain('data-tab="roles"');
  });
});

describe("a person's Access panel (decision 431)", () => {
  const people = [{ email: "ada@a.org", name: "Ada", role: "admin" }, { email: "ben@a.org", name: "Ben", role: "agent", grant: ["outcomes.approve_release"], deny: ["outcomes.dashboards"] }];
  const page = (accessFor: string) => usersPage(view({ privileges: { platform: {}, org: {} }, logins: people } as never), { ...noUsersUi(), accessFor }, "ada@a.org");
  it("counts a person's exceptions beside their role", () => {
    expect(page("")).toContain('data-user="access" data-email="ben@a.org" aria-expanded="false">Access <span class="pill unrouted">2 for this person</span>');
    expect(page("")).not.toContain("What Ben can do");
  });
  it("shows every privilege, what the role gives, the choice for this person and where the result comes from", () => {
    const html = page("ben@a.org");
    expect(html).toContain("What Ben can do");
    expect(html).toMatch(/data-user-exc="ben@a\.org\|outcomes\.approve_release"[^>]*>\s*<option value="role">As the role<\/option><option value="on" selected>Always on/);
    expect(html).toContain('<span class="pill ready">On</span> <span class="muted">Set for this person</span>');
    expect(html).toContain('<span class="pill off">Off</span> <span class="muted">Set for this person</span>');
    expect(html).toContain("From the role: Fulfilment agent");
  });
  it("shows an Administrator and your own account without choices, and says why", () => {
    const html = page("ada@a.org");
    expect(html).toContain("An Administrator always holds every privilege, so it has no exceptions.");
    expect(html).not.toContain("data-user-exc");
  });
});

describe("areas in a person's Access panel (decision 435)", () => {
  const people = [{ email: "ada@a.org", name: "Ada", role: "admin" }, { email: "ben@a.org", name: "Ben", role: "agent", grant: ["outcomes.area.proposals.view", "outcomes.area.proposals.edit"], deny: ["outcomes.area.proposals.delete"] }];
  const html = usersPage(view({ privileges: { platform: {}, org: {} }, logins: people } as never), { ...noUsersUi(), accessFor: "ben@a.org" }, "ada@a.org");
  it("shows each area as one line with a level for this person, not three", () => {
    expect(html).toMatch(/data-user-level="ben@a\.org\|proposals"[^>]*><option value="role">As the role<\/option><option value="none">None<\/option><option value="view">View only<\/option><option value="edit" selected>Edit<\/option>/);
    expect(html).toMatch(/data-user-level="ben@a\.org\|gifts"[^>]*><option value="role" selected>/);
    expect(html).not.toContain('data-user-exc="ben@a.org|outcomes.area.');
    expect(html).toContain('data-user-exc="ben@a.org|outcomes.dashboards"'); // the other privileges stay on or off
  });
  it("shows a level as three icons with its words for a screen reader, and counts the area once", () => {
    expect(html).toContain('<span class="lv-icons" role="img" aria-label="Edit" title="Edit">');
    expect(html).toContain('<span class="lv-icons" role="img" aria-label="View only" title="View only">');
    expect(html).toContain("1 for this person");
  });
});


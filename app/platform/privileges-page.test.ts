/**
 * privileges-page.test.ts
 *
 * What it does: tests the Privileges tab of the platform console (DECISIONS 428), with invented changes: the three account types, one row a role with its summary, a role opened in place with a switch and an explanation for each privilege, the Administrator that cannot be changed, and a changed role.
 * Who calls it: vitest. Depends on: privileges-page.ts, privileges-ui.ts and platform-page.ts.
 */

import { describe, expect, it } from "vitest";
import { noPlatformUi, platformPage } from "./platform-page";
import { privilegesHtml } from "./privileges-page";
import { noPrivilegesUi } from "./privileges-ui";

const ui = (over = {}) => ({ ...noPrivilegesUi(), loaded: true, ...over });

describe("the Privileges tab", () => {
  it("is the second tab of the platform console, and the organisations stay the first", () => {
    const html = platformPage({ ...noPlatformUi(), loaded: true });
    expect(html).toContain('data-plat="tab" data-tab="privileges"');
    expect(html).toMatch(/aria-selected="true"[^>]*data-tab="orgs"/);
    expect(platformPage({ ...noPlatformUi(), tab: "privileges" })).toContain("Loading the privileges.");
  });
  it("lists the three account types only, never a role, in its menu", () => {
    const html = privilegesHtml(ui());
    expect(html.match(/data-priv="type"/g)?.length).toBe(3);
    expect(html).toMatch(/pv-type on"[^>]*data-type="organisation"/);
    expect(html).toContain("<small>4 roles</small>"); // the funder's
  });
  it("shows one row a role with a summary under each area, in words", () => {
    const html = privilegesHtml(ui());
    expect(html).toContain("<h2 id=\"pv-h\">Organisation roles</h2>");
    for (const area of ["The work", "Dashboard", "Data", "Administration", "Approvals"]) expect(html).toContain(`<span>${area}</span>`);
    expect(html).toContain("Fulfilment manager");
    expect(html).toContain('<span class="pill unrouted">Mixed</span>'); // the Fulfilment agent views the six areas of the work and not Setup
    expect(html).toContain('<span class="pill ready">Edit and delete</span>'); // the Gifts officer edits and deletes in every area
    expect(html).not.toContain("No Amal Platform permission"); // not a role to set
    expect(html).not.toContain("data-priv-set"); // nothing is open yet
  });
  it("opens a role in place with a switch and an explanation for each privilege", () => {
    const html = privilegesHtml(ui({ type: "funder", open: "manager" }));
    expect(html).toMatch(/data-priv="open" data-role="manager" aria-expanded="true"/);
    expect(html).toContain("Privileges of Manager");
    expect(html).toMatch(/checked[^>]*data-priv-set="manager\|outcomes\.funder_approve"/);
    expect(html).toContain('role="tooltip">Approve or decline a proposal or an amendment for the funder.');
    expect(html).toContain("<li>Never sees partner names, partner prices or another funder&#39;s proposals.</li>");
  });
  it("shows the Administrator's switches but does not let them move, and says why", () => {
    const html = privilegesHtml(ui({ type: "partner", open: "admin" }));
    expect(html).toContain("Always everything");
    expect(html).toContain("so nobody can be locked out");
    expect(html.match(/disabled/g)?.length).toBe(3);
    expect(html).not.toContain('data-priv="reset"');
  });
  it("marks a changed role and offers to put it back", () => {
    const html = privilegesHtml(ui({ type: "funder", open: "manager", saved: { roles: { funder: { manager: [] } } } }));
    expect(html).toContain('<span class="pill unrouted">Changed</span>');
    expect(html).toContain('data-priv="reset" data-role="manager"');
    expect(html).not.toMatch(/checked[^>]*data-priv-set="manager\|/);
  });
  it("shows the server's refusal in words", () => {
    expect(privilegesHtml(ui({ error: "That role was not found." }))).toContain('role="alert">That role was not found.');
  });
  it("offers to add a role, with a name and a role to copy", () => {
    expect(privilegesHtml(ui())).toContain('data-priv="add-open"');
    const html = privilegesHtml(ui({ adding: true, type: "funder" }));
    expect(html).toContain("Add a funder role");
    expect(html).toContain('id="pv-new-name"');
    expect(html).toContain('<optgroup label="Copy one of your roles">');
    expect(html).toMatch(/<option value="compliance" data-what="[^"]+">Compliance manager<\/option>/);
    expect(html).not.toContain("By what they do"); // starting points are for organisation roles
    expect(html).not.toContain('data-priv="add-open"');
  });
  it("offers an organisation the starting points by what a person does and by how much they may do (DECISIONS 454)", () => {
    const html = privilegesHtml(ui({ adding: true, type: "organisation" }));
    for (const group of ["By what they do", "By how much they may do", "Copy one of your roles"]) expect(html).toContain(`<optgroup label="${group}">`);
    for (const name of ["Programmes and delivery", "Donor care", "Beneficiary records and safeguarding", "Finance and funders", "Reports and communications", "Data and systems", "Looks only", "Dashboard only"]) expect(html).toContain(`>${name}</option>`);
    expect(html).toContain('<option value="start:donor-care"');
    expect(html).toContain(">Start empty</option>");
    expect(html).not.toMatch(/<option value="admin"/); // the Administrator is never copied
  });
  it("lets an organisation rename and remove any of its roles but the Administrator, and tells one with only the Administrator what to do next (DECISIONS 454)", () => {
    const open = (role: string, saved = {}) => privilegesHtml(ui({ scope: "org", type: "organisation", open: role, saved }));
    expect(open("manager")).toContain('data-priv="remove" data-role="manager"');
    expect(open("admin")).not.toContain('data-priv="remove"');
    const only = open("", { hidden: { organisation: ["manager", "gifts", "agent", "viewer"] } });
    expect(only).toContain("The Administrator is the only role an organisation must have.");
    expect(open("")).not.toContain("is the only role an organisation must have");
  });
  it("lets a role added here and a standard role be renamed and removed, and never the Administrator", () => {
    const saved = { added: { funder: [{ id: "p-board", name: "Board member" }] } };
    const html = privilegesHtml(ui({ type: "funder", open: "p-board", saved }));
    expect(html).toContain('<span class="pill blue">Added here</span>');
    expect(html).toContain('id="pv-rename" value="Board member"');
    expect(html).toContain('data-priv="remove" data-role="p-board"');
    expect(privilegesHtml(ui({ type: "funder", open: "manager", saved }))).toContain('data-priv="remove" data-role="manager"'); // a standard role can be removed too (DECISIONS 455)
    expect(privilegesHtml(ui({ type: "funder", open: "admin", saved }))).not.toContain('data-priv="remove"');
  });
  it("shows an organisation its own roles over the platform's: a standard added role is set but not removed there", () => {
    const below = { added: { funder: [{ id: "p-board", name: "Board member" }] }, roles: { funder: { manager: [] } } };
    const html = privilegesHtml(ui({ scope: "org", type: "funder", open: "p-board", below, saved: { roles: { funder: { "p-board": ["outcomes.funder_approve"] } } } }));
    expect(html).toContain('data-priv-scope="org"');
    expect(html).toContain("in this organisation");
    expect(html).toContain("Board member");
    expect(html).toContain('<span class="pill unrouted">Changed</span>');
    expect(html).not.toContain('data-priv="remove"');
    expect(html).toContain("kept in this organisation's history");
  });
  it("sets an area of the work with three icons, view, edit and delete, lit up to the level held (decision 435)", () => {
    const html = privilegesHtml(ui({ open: "agent" }));
    expect(html).toMatch(/class="pv-ic on"[^>]*data-priv-level="agent\|gifts\|view" data-now="view" aria-pressed="true"/);
    expect(html).toMatch(/class="pv-ic"[^>]*data-priv-level="agent\|gifts\|edit" data-now="view" aria-pressed="false"/);
    expect(html).toMatch(/class="pv-ic del"[^>]*data-priv-level="agent\|gifts\|delete"/);
    expect(html).toMatch(/data-priv-level="agent\|setup\|view" data-now="none" aria-pressed="false"/);
    expect(html).toContain('data-tip="View: The Beneficiary register and enrolments.'); // the words float on hover or focus
    expect(html).toContain('aria-label="Beneficiaries, Delete: Remove a beneficiary added by mistake'); // and are read out
    expect(html).not.toContain('data-priv-set="agent|outcomes.area.'); // never a switch for an area
    expect(html).toContain('data-priv-set="agent|outcomes.dashboards"'); // the rest stay switches
  });
  it("shows the Administrator's icons lit and not pressable", () => {
    expect(privilegesHtml(ui({ open: "admin" }))).toMatch(/class="pv-ic on del"[^>]*data-now="delete" aria-pressed="true"[^>]*aria-disabled="true"/);
  });
});

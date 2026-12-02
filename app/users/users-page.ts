/**
 * users-page.ts
 *
 * What it does: the Users page (DECISIONS 338, laid out by type in DECISIONS 421). Every account is of a type: the Organisation's own people, a Partner's people or a Funder's people, each type in its own tab with its own roles. One row a person: name, email, role, organisation, status, last sign-in, and three square buttons (pause, new password, delete). Adding a person starts with the type, which brings that type's roles and, for a partner or funder, the organisation.
 * Who calls it: app/draw/page-body.ts, for a person who may change settings, when the Users feature is on. Depends on: the staff roles, the partner and funder roles, the View type, the invite card and the date helper. Pure: it takes a View and the screen state and returns HTML.
 * Data flow: the list comes from /api/me (names, emails, roles; never a password or hash). The buttons are handled in app/users/users-events.ts, which asks the server and reads the list again.
 *
 * UX: every control has a visible label or, for the square buttons, a hover label and a screen-reader name; an account switched off is said in words; your own row has no buttons, since you cannot switch yourself off.
 */

import { PARTNER_ACCESS, partnerAccessOf } from "../../modules/13-partner-portal/partner-access";
import { FUNDER_ACCESS, funderAccessOf } from "../../modules/29-proposals/funder-access";
import { ROLES } from "../../modules/00-platform/roles";
import { introHtml } from "../shared/intro";
import { inviteCardHtml, type Invite } from "./invite";
import { shortDateTime } from "../shared/dates";
import { esc, type View } from "../shared/pages";

// --- Types and screen state ---
export type AccountType = "organisation" | "partner" | "funder";
export interface UsersUi { adding: boolean; addType: AccountType; addOrg: string; tab: AccountType; resetFor: string; message: string; error: string; invite: Invite | null } // addOrg: the partner or funder chosen in the add form (from Invite their administrator)
export const noUsersUi = (): UsersUi => ({ adding: false, addType: "organisation", addOrg: "", tab: "organisation", resetFor: "", message: "", error: "", invite: null });

// Where a person signs in. Outside a browser (the tests) there is no address.
export const signInLink = (): string => `${(globalThis as { location?: { origin?: string } }).location?.origin ?? ""}/app/`;

type Person = NonNullable<View["logins"]>[number];
// Rule (DECISIONS 421): the type of an account follows from what it signs in as, so accounts made before types existed need no change.
export const typeOf = (l: Pick<Person, "role">): AccountType => (l.role === "partner" ? "partner" : l.role === "funder" ? "funder" : "organisation");
const TYPE_WORDS: Record<AccountType, { tab: string; one: string }> = { organisation: { tab: "Organisation", one: "Organisation user" }, partner: { tab: "Partners", one: "Partner user" }, funder: { tab: "Funders", one: "Funder user" } };
const ORG_ROLES = ROLES.filter((r) => r.id !== "none");

// The roles a type offers, as options, the current one chosen.
function roleOptions(type: AccountType, current: string): string {
  const list = type === "partner" ? PARTNER_ACCESS.map((a) => ({ id: a.id, name: a.name, what: a.what })) : type === "funder" ? FUNDER_ACCESS.map((a) => ({ id: a.id, name: a.name, what: a.what })) : ORG_ROLES.map((r) => ({ id: r.id, name: r.name, what: r.blurb }));
  return list.map((r) => `<option value="${esc(r.id)}"${r.id === current ? " selected" : ""} title="${esc(r.what)}">${esc(r.name)}</option>`).join("");
}
const roleOf = (l: Person): string => (typeOf(l) === "partner" ? partnerAccessOf(l.access) : typeOf(l) === "funder" ? funderAccessOf(l.access) : l.role);

// --- The square buttons (DECISIONS 421): an icon, a hover label and a screen-reader name ---
const ICON = {
  pause: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  resume: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>`,
  key: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg>`,
  bin: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>`,
};
const square = (what: string, label: string, icon: string, email: string, extra = ""): string => `<button type="button" class="us-sq${what === "remove" ? " danger" : ""}" data-user="${what}" data-email="${esc(email)}" title="${esc(label)}" aria-label="${esc(label)}"${extra}>${icon}</button>`;

// --- The page ---
export function usersPage(v: View, ui: UsersUi, me: string): string {
  const people = v.logins ?? [];
  const partners = v.projects ?? [];
  const funders = v.proposals?.funders ?? [];
  const orgName = v.orgName || "This organisation";
  const orgOf = (l: Person): string => (typeOf(l) === "partner" ? partners.find((p) => p.id === l.partnerId)?.name ?? "" : typeOf(l) === "funder" ? funders.find((f) => f.id === l.funderId)?.name ?? "" : orgName);
  const count = (t: AccountType) => people.filter((l) => typeOf(l) === t).length;
  const tabs = (["organisation", "partner", "funder"] as AccountType[]).map((t) => `<button type="button" role="tab" aria-selected="${ui.tab === t}" class="${ui.tab === t ? "on" : ""}" data-user="tab" data-tab="${t}">${TYPE_WORDS[t].tab} <span class="muted">(${count(t)})</span></button>`).join("");
  const shown = people.filter((l) => typeOf(l) === ui.tab).sort((a, b) => orgOf(a).localeCompare(orgOf(b)) || a.name.localeCompare(b.name));
  const rows = shown.map((l) => {
    const you = l.email === me, on = l.active !== false, t = typeOf(l);
    const role = you ? esc(t === "organisation" ? ROLES.find((r) => r.id === l.role)?.name ?? l.role : roleOf(l)) : `<select data-user-role="${esc(l.email)}" data-type="${t}" aria-label="Role of ${esc(l.name)}">${roleOptions(t, roleOf(l))}</select>`;
    const buttons = you ? '<span class="muted">You</span>' : `${on ? square("toggle", "Pause: they cannot sign in until resumed", ICON.pause, l.email, ' data-on="1"') : square("toggle", "Resume: they can sign in again", ICON.resume, l.email, ' data-on="0"')}${square("reset-open", "Reset password: set a temporary one", ICON.key, l.email)}${square("remove", "Delete this person", ICON.bin, l.email)}`;
    return `<tr${on ? "" : ' class="off"'}><th scope="row"><b>${esc(l.name)}</b></th><td>${esc(l.email)}</td><td>${role}</td><td>${esc(orgOf(l))}</td>
      <td>${on ? '<span class="pill ready">Active</span>' : '<span class="pill review">Paused</span>'}${l.mustChange ? '<div class="muted">No password chosen yet</div>' : ""}</td>
      <td>${l.lastSignIn ? esc(shortDateTime(l.lastSignIn)) : '<span class="muted">Never</span>'}</td><td class="us-act">${buttons}</td></tr>
      ${ui.resetFor === l.email ? `<tr class="us-reset"><td colspan="7"><label class="wf-field"><span>Temporary password for ${esc(l.name)} (12 or more characters)</span><input id="us-temp" type="password" autocomplete="new-password"></label><div class="actions"><button class="primary" type="button" data-user="reset" data-email="${esc(l.email)}">Set it</button><button type="button" data-user="reset-cancel">Cancel</button></div><p class="muted">They must choose their own at the next sign-in. Tell them the temporary one in person or by phone, never in a message with their email.</p></td></tr>` : ""}`;
  }).join("");
  const empty = ui.tab === "organisation" ? "No one has an account here yet." : ui.tab === "partner" ? "No partner people yet. Add a person of type Partner: you make the partner's administrator, and they add their own people." : "No funder people yet. Add a person of type Funder: you make the funder's administrator, and they add their own people.";
  // The add form: the type first, then what that type needs.
  const at = ui.addType;
  const orgField = at === "partner" ? `<label class="wf-field"><span>Partner</span><select id="us-org"><option value="">Choose a partner</option>${partners.map((p) => `<option value="${esc(p.id)}"${p.id === ui.addOrg ? " selected" : ""}>${esc(p.name)}</option>`).join("")}<option value="new">A new partner…</option></select></label><label class="wf-field us-new" hidden><span>New partner's name</span><input id="us-org-name" autocomplete="off"></label>`
    : at === "funder" ? `<label class="wf-field"><span>Funder</span><select id="us-org"><option value="">Choose a funder</option>${funders.map((f) => `<option value="${esc(f.id)}"${f.id === ui.addOrg ? " selected" : ""}>${esc(f.name)}</option>`).join("")}<option value="new">A new funder…</option></select></label><label class="wf-field us-new" hidden><span>New funder's name</span><input id="us-org-name" autocomplete="off"></label><label class="wf-field us-new" hidden><span>Its currency</span><input id="us-org-cur" maxlength="3" placeholder="GBP" autocomplete="off"></label>`
    : "";
  const form = ui.adding ? `<form class="card us-form" data-user="add-form" aria-labelledby="us-ah"><h2 id="us-ah">Add a person</h2>
    <p class="muted">${at === "organisation" ? "Someone who works in this organisation." : `The ${at}'s administrator. They then add their own people on their screen.`} OUTCOMES does not email them: after adding them you can send the invitation from your own email.</p>
    <div class="pf-grid">
      <label class="wf-field"><span>Type</span><select id="us-type" data-user-type>${(["organisation", "partner", "funder"] as AccountType[]).map((t) => `<option value="${t}"${t === at ? " selected" : ""}>${TYPE_WORDS[t].one}</option>`).join("")}</select></label>
      ${orgField}
      <label class="wf-field"><span>Name</span><input id="us-name" autocomplete="off" required></label>
      <label class="wf-field"><span>Email</span><input id="us-email" type="email" autocomplete="off" required></label>
      <label class="wf-field"><span>Role</span><select id="us-role">${roleOptions(at, at === "organisation" ? "agent" : "admin")}</select></label>
      <label class="wf-field"><span>Temporary password (12 or more characters)</span><input id="us-pass" type="password" autocomplete="new-password" required></label>
    </div><div class="actions"><button class="primary" type="button" data-user="add">Add the person</button><button type="button" data-user="add-cancel">Cancel</button></div></form>` : "";
  return `<h1>Users</h1>
    ${introHtml(`The people who can sign in, by type: this organisation's own people, partners' people and funders' people, each with the roles of its type. For a partner or a funder you add its administrator, who then adds its own people. A person from the CRM is also kept inside the limits of their CRM role. Everyone chooses their own password at their first sign-in.`)}
    ${ui.message ? `<div class="note" role="status">${esc(ui.message)}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    ${ui.invite ? inviteCardHtml(ui.invite, signInLink()) : ""}${form}
    <div class="card"><div class="pf-head"><nav class="tabs us-tabs" role="tablist" aria-label="Types of people">${tabs}</nav><button class="primary" type="button" data-user="add-open">Add a person</button></div>
      ${shown.length === 0 ? `<div class="empty">${empty}</div>` : `<div class="tablewrap"><table class="us-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Organisation</th><th>Status</th><th>Last sign-in</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>`}
      <p class="muted">${ui.tab === "organisation" ? "This organisation always keeps one active Organisation administrator." : `Each ${ui.tab} keeps one active administrator, who manages its own people.`} Pausing keeps the person's record, so resuming brings everything back.</p></div>`;
}

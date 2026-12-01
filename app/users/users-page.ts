/**
 * users-page.ts
 *
 * What it does: the Users page (DECISIONS 338): the people of this organisation who can sign in. Their role, the partner a partner account belongs to, whether the account is on, when they last signed in, and what an administrator can do: add a person with a temporary password, change a role, switch an account off or on, set a new temporary password, remove.
 * Who calls it: app/main.ts, for a person who may change settings, when the Users feature is on. Depends on: the example roles (modules/00-platform/roles.ts), the View type and the feature switch. Pure: it takes a View and the screen state and returns HTML.
 * Data flow: the list comes from /api/me (names, emails, roles; never a password or hash). The buttons are handled in app/users/users-events.ts, which asks the server and reads the list again.
 * UX: every control has a visible label; an account switched off is said in words; the one that is you has no buttons, since you cannot switch yourself off.
 */

import { FUNDER_ACCESS } from "../../modules/29-proposals/funder-access";
import { introHtml } from "../shared/intro";
import { inviteCardHtml, type Invite } from "./invite";
import { ROLES } from "../../modules/00-platform/roles";
import { shortDateTime } from "../shared/dates";
import { esc, type View } from "../shared/pages";

export interface UsersUi { adding: boolean; resetFor: string; message: string; error: string; invite: Invite | null }
export const noUsersUi = (): UsersUi => ({ adding: false, resetFor: "", message: "", error: "", invite: null });

// Where a person signs in. Outside a browser (the tests) there is no address.
export const signInLink = (): string => `${(globalThis as { location?: { origin?: string } }).location?.origin ?? ""}/app/`;

const roleOptions = (current: string, partnerOk: boolean): string => `${ROLES.map((r) => `<option value="${esc(r.id)}"${r.id === current ? " selected" : ""}>${esc(r.name)}</option>`).join("")}${partnerOk ? `<option value="partner"${current === "partner" ? " selected" : ""}>Partner</option><option value="funder"${current === "funder" ? " selected" : ""}>Funder</option>` : ""}`;
// A funder account's level (DECISIONS 417).
const accessOptions = (current: string): string => FUNDER_ACCESS.map((a) => `<option value="${a.id}"${a.id === current ? " selected" : ""} title="${esc(a.what)}">${a.name}</option>`).join("");

export function usersPage(v: View, ui: UsersUi, me: string): string {
  const people = v.logins ?? [];
  const partners = v.projects ?? [];
  const partnerSelect = (current: string, id: string): string => `<select data-user-partner="${esc(id)}" aria-label="Partner for ${esc(id)}"><option value="">Choose a partner</option>${partners.map((p) => `<option value="${esc(p.id)}"${p.id === current ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select>`;
  const funders = v.proposals?.funders ?? [];
  const funderSelect = (current: string, id: string): string => `<select data-user-funder="${esc(id)}" aria-label="Funder for ${esc(id)}">${funders.map((f) => `<option value="${esc(f.id)}"${f.id === current ? " selected" : ""}>${esc(f.name)}</option>`).join("")}</select> <select data-user-access="${esc(id)}" aria-label="Access for ${esc(id)}">${accessOptions(current === "" ? "viewer" : (people.find((p) => p.email === id)?.access ?? "viewer"))}</select>`;
  const rows = people.map((l) => {
    const you = l.email === me;
    const on = l.active !== false;
    return `<tr${on ? "" : ' class="off"'}><th scope="row"><b>${esc(l.name)}</b>${you ? ' <span class="pill">You</span>' : ""}<div class="muted">${esc(l.email)}</div></th>
      <td>${you ? esc(ROLES.find((r) => r.id === l.role)?.name ?? l.role) : `<select data-user-role="${esc(l.email)}" aria-label="Role of ${esc(l.name)}">${roleOptions(l.role, true)}</select>`}${l.role === "partner" ? `<div>${you ? esc(partners.find((p) => p.id === l.partnerId)?.name ?? "") : partnerSelect(l.partnerId ?? "", l.email)}</div>` : ""}${l.role === "funder" ? `<div>${you ? esc(funders.find((f) => f.id === l.funderId)?.name ?? "") : funderSelect(l.funderId ?? "", l.email)}</div>` : ""}</td>
      <td>${on ? '<span class="pill ready">Active</span>' : '<span class="pill review">Switched off</span>'}${l.mustChange ? '<div class="muted">Has not chosen a password yet</div>' : ""}</td>
      <td>${l.lastSignIn ? esc(shortDateTime(l.lastSignIn)) : '<span class="muted">Never</span>'}</td>
      <td class="us-act">${you ? '<span class="muted">This is your account</span>' : `<button type="button" data-user="toggle" data-email="${esc(l.email)}" data-on="${on ? "1" : "0"}">${on ? "Switch off" : "Switch on"}</button> <button type="button" data-user="reset-open" data-email="${esc(l.email)}">New password</button> <button type="button" data-user="remove" data-email="${esc(l.email)}">Remove</button>`}</td></tr>
      ${ui.resetFor === l.email ? `<tr class="us-reset"><td colspan="5"><label class="wf-field"><span>Temporary password for ${esc(l.name)} (12 or more characters)</span><input id="us-temp" type="password" autocomplete="new-password"></label><div class="actions"><button class="primary" type="button" data-user="reset" data-email="${esc(l.email)}">Set it</button><button type="button" data-user="reset-cancel">Cancel</button></div><p class="muted">They must choose their own at the next sign-in. Tell them the temporary one in person or by phone, never in a message with their email.</p></td></tr>` : ""}`;
  }).join("");
  const form = ui.adding ? `<form class="card us-form" data-user="add-form" aria-labelledby="us-ah"><h2 id="us-ah">Add a person</h2>
    <p class="muted">OUTCOMES does not email the new person. After adding them you can send the invitation from your own email.</p>
    <div class="pf-grid">
      <label class="wf-field"><span>Name</span><input id="us-name" autocomplete="off" required></label>
      <label class="wf-field"><span>Email</span><input id="us-email" type="email" autocomplete="off" required></label>
      <label class="wf-field"><span>Role</span><select id="us-role">${roleOptions("agent", true)}</select></label>
      <label class="wf-field"><span>Partner, for a partner account</span><select id="us-partner"><option value="">None</option>${partners.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select></label>
      <label class="wf-field"><span>Funder, for a funder account</span><select id="us-funder"><option value="">None</option>${funders.map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join("")}</select></label>
      <label class="wf-field"><span>Funder access</span><select id="us-access">${accessOptions("viewer")}</select></label>
      <label class="wf-field"><span>Temporary password (12 or more characters)</span><input id="us-pass" type="password" autocomplete="new-password" required></label>
    </div><div class="actions"><button class="primary" type="button" data-user="add">Add the person</button><button type="button" data-user="add-cancel">Cancel</button></div></form>` : "";
  return `<h1>Users</h1>
    ${introHtml(`The people who can sign in to this organisation, and what each may do. A person from the CRM is also kept inside the limits of their CRM role. Everyone chooses their own password at their first sign-in.`)}
    ${ui.message ? `<div class="note" role="status">${esc(ui.message)}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    ${ui.invite ? inviteCardHtml(ui.invite, signInLink()) : ""}${form}
    <div class="card"><div class="pf-head"><h2>People <span class="muted">(${people.length})</span></h2><button class="primary" type="button" data-user="add-open">Add a person</button></div>
      ${people.length === 0 ? '<div class="empty">No one has an account here yet.</div>' : `<div class="tablewrap"><table class="us-table"><thead><tr><th>Person</th><th>Role</th><th>Status</th><th>Last sign-in</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>`}
      <p class="muted">An organisation always keeps one active administrator. Switching a person off keeps their record, so switching them on again brings everything back.</p></div>`;
}

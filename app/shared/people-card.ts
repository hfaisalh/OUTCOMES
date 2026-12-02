/**
 * people-card.ts
 *
 * What it does: the "Your people" card a partner's or funder's administrator uses to manage its own people (DECISIONS 417, 421): each person with their role, pause or resume, a temporary password and delete as labelled square buttons, and adding a person. The same card on both screens.
 * Who calls it: app/funder/funder-home.ts (prefix fnu) and app/portal/partner-home.ts (prefix pnu). Their events send `${prefix}-add`, `-access`, `-active`, `-reset` and `-remove`.
 * Depends on: the date helper and esc. Pure: data in, HTML out.
 *
 * UX: a labelled field for everything; square buttons with a hover label and a screen-reader name; the organisation always keeps one active administrator (the server refuses otherwise and says why); a temporary password is told in person, never in a message.
 */

import { shortDateTime } from "./dates";
import { esc } from "./pages";
import { personButtons } from "./square-button";

export interface PeopleCardState { adding: boolean; resetFor: string }
export interface Person { email: string; name: string; access?: string; active?: boolean; lastSignIn?: string; mustChange?: boolean }
type Role = { id: string; name: string; what: string };

export function peopleCardHtml(people: Person[] | undefined, roles: Role[], prefix: string, ui: PeopleCardState, me = ""): string {
  if (!people) return "";
  const pick = (cur: string, email: string) => `<select data-${prefix}-access="${esc(email)}" aria-label="Role of ${esc(email)}">${roles.map((r) => `<option value="${r.id}"${r.id === cur ? " selected" : ""} title="${esc(r.what)}">${esc(r.name)}</option>`).join("")}</select>`;
  const rows = people.map((p) => {
    const on = p.active !== false, you = p.email === me;
    return `<li class="fu-row"><div><b>${esc(p.name)}</b> <span class="muted">${esc(p.email)}</span><div class="muted">${p.lastSignIn ? `Last signed in ${shortDateTime(p.lastSignIn)}` : "Not signed in yet"}${on ? "" : ". Paused"}</div></div>
      <div class="actions">${you ? `<span class="muted">${esc(roles.find((r) => r.id === p.access)?.name ?? "")} (you)</span>` : `${pick(p.access ?? roles[roles.length - 1]!.id, p.email)}${personButtons("data-action", prefix, p.email, on)}`}</div>
      ${ui.resetFor === p.email ? `<div class="prp-form prp-row"><label>Temporary password (12 or more characters)<input id="${prefix}-temp" type="password" autocomplete="new-password"></label><button type="button" data-action="${prefix}-reset" data-email="${esc(p.email)}">Set it</button><button type="button" data-action="${prefix}-reset-cancel">Cancel</button></div>` : ""}</li>`;
  }).join("");
  const add = ui.adding ? `<div class="prp-form" role="group" aria-labelledby="${prefix}-add-h"><h3 id="${prefix}-add-h">Add a person</h3>
    <div class="prp-row"><label>Name<input id="${prefix}-name" autocomplete="off"></label><label>Email<input id="${prefix}-email" type="email" autocomplete="off"></label>
      <label>Role<select id="${prefix}-access">${roles.map((r, i) => `<option value="${r.id}"${i === roles.length - 1 ? " selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>
      <label>Temporary password (12 or more characters)<input id="${prefix}-pass" type="password" autocomplete="new-password"></label></div>
    <div class="actions"><button type="button" class="primary" data-action="${prefix}-add">Add the person</button><button type="button" data-action="${prefix}-add-cancel">Cancel</button></div>
    <p class="muted">Tell them the temporary password in person or by phone. They choose their own at their first sign-in.</p></div>` : `<div class="actions"><button type="button" data-action="${prefix}-add-open">Add a person</button></div>`;
  return `<section class="card" aria-labelledby="${prefix}-h"><h2 id="${prefix}-h">Your people</h2>
    <p class="muted">${roles.map((r) => `<b>${esc(r.name)}</b>: ${esc(r.what)}`).join(" ")}</p>
    <ul class="phome-list">${rows}</ul>${add}</section>`;
}

/**
 * funder-people.ts
 *
 * What it does: the "Your people" card on a funder's screen, for its administrator only (DECISIONS 417): who can sign in for the funder, each one's level, switching a person off or on, a temporary password, removing, and adding a person.
 * Who calls it: funder-home.ts. Depends on: the funder levels, the funder screen state and esc. Pure: data in, HTML out.
 *
 * UX: a labelled field for everything; the funder always keeps one active administrator (the server refuses otherwise and says why); a temporary password is told in person, never in a message.
 */

import { FUNDER_ACCESS } from "../../modules/29-proposals/funder-access";
import type { FunderScreen } from "../shared/api";
import { shortDateTime } from "../shared/dates";
import { esc } from "../portal/partner-outcomes";
import { funderUi } from "./funder-ui";

export function peopleCardHtml(s: FunderScreen): string {
  if (!s.people) return "";
  const levels = (cur: string, email: string) => `<select data-fnu-access="${esc(email)}" aria-label="Access of ${esc(email)}">${FUNDER_ACCESS.map((a) => `<option value="${a.id}"${a.id === cur ? " selected" : ""} title="${esc(a.what)}">${a.name}</option>`).join("")}</select>`;
  const rows = s.people.map((p) => {
    const on = p.active !== false;
    return `<li class="fu-row"><div><b>${esc(p.name)}</b> <span class="muted">${esc(p.email)}</span><div class="muted">${p.lastSignIn ? `Last signed in ${shortDateTime(p.lastSignIn)}` : "Not signed in yet"}${on ? "" : ". Switched off"}</div></div>
      <div class="actions">${levels(p.access ?? "compliance", p.email)}<button type="button" data-action="fnu-active" data-email="${esc(p.email)}" data-on="${on ? "1" : "0"}">${on ? "Switch off" : "Switch on"}</button><button type="button" data-action="fnu-reset-open" data-email="${esc(p.email)}">New password</button><button type="button" data-action="fnu-remove" data-email="${esc(p.email)}">Remove</button></div>
      ${funderUi.resetFor === p.email ? `<div class="prp-form prp-row"><label>Temporary password (12 or more characters)<input id="fnu-temp" type="password" autocomplete="new-password"></label><button type="button" data-action="fnu-reset" data-email="${esc(p.email)}">Set it</button><button type="button" data-action="fnu-reset-cancel">Cancel</button></div>` : ""}</li>`;
  }).join("");
  const add = funderUi.adding ? `<div class="prp-form" role="group" aria-labelledby="fnu-add-h"><h3 id="fnu-add-h">Add a person</h3>
    <div class="prp-row"><label>Name<input id="fnu-name" autocomplete="off"></label><label>Email<input id="fnu-email" type="email" autocomplete="off"></label>
      <label>Access<select id="fnu-access">${FUNDER_ACCESS.map((a) => `<option value="${a.id}"${a.id === "compliance" ? " selected" : ""}>${a.name}</option>`).join("")}</select></label>
      <label>Temporary password (12 or more characters)<input id="fnu-pass" type="password" autocomplete="new-password"></label></div>
    <div class="actions"><button type="button" class="primary" data-action="fnu-add">Add the person</button><button type="button" data-action="fnu-add-cancel">Cancel</button></div>
    <p class="muted">Tell them the temporary password in person or by phone. They choose their own at their first sign-in.</p></div>` : `<div class="actions"><button type="button" data-action="fnu-add-open">Add a person</button></div>`;
  return `<section class="card" aria-labelledby="fu-h"><h2 id="fu-h">Your people</h2>
    <p class="muted">${FUNDER_ACCESS.map((a) => `<b>${a.name}</b>: ${esc(a.what)}`).join(" ")}</p>
    <ul class="phome-list">${rows}</ul>${add}</section>`;
}

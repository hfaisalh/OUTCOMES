/**
 * privileges-page.ts
 *
 * What it does: the Privileges tab of the platform console (DECISIONS 428). The menu holds the three account types only (Organisation, Partner, Funder). The chosen type shows one row a role, with a summary under each area of the app; a click opens the role in place, with a switch for each privilege and its explanation shown on hover or focus. A changed role is marked and can be put back to its usual set.
 * Who calls it: app/platform/platform-page.ts. Depends on: the catalogue and role sets (modules/30-privileges), and the shared switch. Pure: the screen state in, HTML out.
 * Data flow: the clicks and switches are handled in privileges-events.ts, which asks the server and draws again from its answer.
 *
 * UX: roles are rows, so more roles make the list longer and never wider; the areas are the fixed columns. An on or off is always a word or a switch position, never colour alone. The Administrator's switches are shown but cannot be moved, with the reason in words.
 */

import { ACCOUNT_TYPES, ALWAYS, areasOf, privilegesOfType, type AccountType } from "../../modules/30-privileges/catalogue";
import { roleSetsOf, type RoleSet } from "../../modules/30-privileges/role-sets";
import { esc } from "../shared/pages";
import { switchHtml } from "../shared/switch";
import type { PrivilegesUi } from "./privileges-ui";

// --- The summary of one area for one role: All, None, or how many ---
function summary(type: AccountType, role: RoleSet, area: string): string {
  const inArea = privilegesOfType(type).filter((p) => p.area === area);
  const on = inArea.filter((p) => role.privileges.includes(p.id)).length;
  if (on === 0) return '<span class="muted">None</span>';
  return on === inArea.length ? `<span class="pill ready">${inArea.length === 1 ? "Yes" : "All"}</span>` : `<span class="pill unrouted">${on} of ${inArea.length}</span>`;
}

// --- The opened role: one card an area, one switch a privilege ---
function opened(type: AccountType, role: RoleSet): string {
  const all = privilegesOfType(type);
  const cards = areasOf(type).map((area) => `<div class="pv-area"><h3>${esc(area)}</h3>${all.filter((p) => p.area === area).map((p) => {
    const n = all.indexOf(p), tip = `pv-what-${n}`;
    return `<div class="pv-line">${switchHtml({ label: p.name, on: role.privileges.includes(p.id), id: `pv-sw-${n}`, disabled: role.locked, attrs: `data-priv-set="${esc(role.id)}|${esc(p.id)}" aria-describedby="${tip}"` })}<span class="pv-i" aria-hidden="true">i</span><span class="pv-what" id="${tip}" role="tooltip">${esc(p.what)}</span></div>`;
  }).join("")}</div>`).join("");
  const note = role.locked ? '<p class="muted">The Administrator always holds every privilege, so nobody can be locked out.</p>' : "";
  const reset = role.changed ? `<button type="button" data-priv="reset" data-role="${esc(role.id)}">Put back to its usual privileges</button>` : "";
  return `<div class="pv-open"><div class="pv-bar"><b>Privileges of ${esc(role.name)}</b>${reset}</div>${note}<div class="pv-areas">${cards}</div></div>`;
}

function roleRow(type: AccountType, role: RoleSet, open: boolean): string {
  const total = privilegesOfType(type).length;
  const marks = `${role.locked ? '<span class="pill blue">Always everything</span>' : ""}${role.changed ? '<span class="pill unrouted">Changed</span>' : ""}`;
  return `<div class="pv-role"><button type="button" class="pv-row" data-priv="open" data-role="${esc(role.id)}" aria-expanded="${open}">
    <span class="pv-name"><span class="pv-chev" aria-hidden="true">›</span>${esc(role.name)} ${marks}</span>
    ${areasOf(type).map((a) => `<span class="pv-sum">${summary(type, role, a)}</span>`).join("")}<span class="pv-count muted">${role.privileges.length} of ${total}</span></button>${open ? opened(type, role) : ""}</div>`;
}

export function privilegesHtml(ui: PrivilegesUi): string {
  if (!ui.loaded) return `${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}<div class="card empty">Loading the privileges.</div>`;
  const type = ACCOUNT_TYPES.find((t) => t.id === ui.type) ?? ACCOUNT_TYPES[0]!;
  const roles = roleSetsOf(type.id, ui.saved), areas = areasOf(type.id);
  const menu = ACCOUNT_TYPES.map((t) => `<button type="button" class="pv-type${t.id === type.id ? " on" : ""}" data-priv="type" data-type="${t.id}" aria-pressed="${t.id === type.id}"><b>${esc(t.name)}</b><small>${roleSetsOf(t.id, ui.saved).length} roles</small></button>`).join("");
  return `${ui.message ? `<div class="note" role="status">${esc(ui.message)}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    <div class="pv"><nav class="card pv-types" aria-label="Account types">${menu}</nav>
    <div><section class="card" aria-labelledby="pv-h"><h2 id="pv-h">${esc(type.name)} roles</h2>
      <p class="muted">${esc(type.who)} Click a role to set what it can do. A change reaches a person the next time they sign in, in every organisation.</p>
      <div class="pv-list" style="--pv-n:${areas.length}"><div class="pv-cols" aria-hidden="true"><span>Role</span>${areas.map((a) => `<span>${esc(a)}</span>`).join("")}</div>
        ${roles.map((r) => roleRow(type.id, r, r.id === ui.open)).join("")}</div></section>
    <section class="card pv-always" aria-labelledby="pv-ah"><h2 id="pv-ah">Always, whatever the role</h2>
      <ul>${ALWAYS[type.id].what.map((w) => `<li>${esc(w)}</li>`).join("")}<li>Every change made here is written to Platform activity, with who made it and when.</li></ul></section></div></div>`;
}

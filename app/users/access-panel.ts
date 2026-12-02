/**
 * access-panel.ts
 *
 * What it does: the Access panel of one person on the Users page (DECISIONS 431): what their role gives, a choice for this person, and the result with where it comes from: the role, or set for this person. An area of the work is one line with a level (None, View, Edit, Delete; DECISIONS 435) shown as three icons; any other privilege is on or off.
 * Who calls it: app/users/users-page.ts, under the person's row. Depends on: the exceptions rules (modules/30-privileges/exceptions.ts) and esc. Pure: the person and the saved roles in, HTML out.
 * Data flow: a choice is handled in app/users/users-events.ts (`user-exception`), which asks the server and reads the people again.
 *
 * UX: on and off are words, never colour alone; the source is always said; an Administrator and your own account are shown without choices, with the reason in words; each privilege's explanation is its hover text and is read out by a screen reader.
 */

import type { AccountType } from "../../modules/30-privileges/catalogue";
import { LEVEL_WORDS, type AreaLevel } from "../../modules/30-privileges/areas";
import { accessRows, areaAccess, type AccessRow, type Exceptions } from "../../modules/30-privileges/exceptions";
import type { SavedPrivileges } from "../../modules/30-privileges/role-sets";
import { levelIconsHtml } from "../shared/level-icons";
import { esc } from "../shared/pages";

export interface AccessPerson extends Exceptions { email: string; name: string }

export function accessPanelHtml(p: AccessPerson, type: AccountType, role: unknown, you: boolean, layers: (SavedPrivileges | undefined)[]): string {
  const { role: set, rows } = accessRows(type, role, p, ...layers);
  const fixed = set?.locked ? "An Administrator always holds every privilege, so it has no exceptions." : you ? "This is your own account. Another administrator can change what you can do." : "";
  const source = (own: boolean): string => `<span class="muted">${own ? "Set for this person" : `From the role${set ? `: ${esc(set.name)}` : ""}`}</span>`;
  // An area of the work: one level for this person (DECISIONS 435), shown as the three icons.
  const areas = areaAccess(rows).map((a) => `<tr><th scope="row"><b>${esc(a.name)}</b><div class="muted">The work</div></th>
    <td>${levelIconsHtml(a.fromRole)}</td>${fixed ? "" : `<td><select data-user-level="${esc(p.email)}|${esc(a.subject)}" aria-label="${esc(a.name)} for ${esc(p.name)}"><option value="role"${a.set ? "" : " selected"}>As the role</option>${(["none", "view", "edit", "delete"] as AreaLevel[]).map((l) => `<option value="${l}"${a.set && a.level === l ? " selected" : ""}>${LEVEL_WORDS[l]}</option>`).join("")}</select></td>`}
    <td>${levelIconsHtml(a.level)} ${source(a.set)}</td></tr>`).join("");
  // Any other privilege: on or off.
  const choice = (r: AccessRow): string => `<select data-user-exc="${esc(p.email)}|${esc(r.privilege.id)}" aria-label="${esc(r.privilege.name)} for ${esc(p.name)}">
    <option value="role"${r.state === "role" ? " selected" : ""}>As the role</option><option value="on"${r.state === "on" ? " selected" : ""}>Always on</option><option value="off"${r.state === "off" ? " selected" : ""}>Always off</option></select>`;
  const others = rows.filter((r) => !r.privilege.ladder).map((r) => `<tr><th scope="row" title="${esc(r.privilege.what)}"><b>${esc(r.privilege.name)}</b><div class="muted">${esc(r.privilege.area)}</div><span class="sr-only">${esc(r.privilege.what)}</span></th>
    <td>${r.fromRole ? "Yes" : '<span class="muted">No</span>'}</td>${fixed ? "" : `<td>${choice(r)}</td>`}
    <td>${r.on ? '<span class="pill ready">On</span>' : '<span class="pill off">Off</span>'} ${source(r.state !== "role")}</td></tr>`).join("");
  return `<div class="us-access"><h3>What ${esc(p.name)} can do</h3>
    ${fixed ? `<p class="muted">${fixed}</p>` : '<p class="muted">The role gives the set. Change a line only where this person needs more or less than their role. It applies the next time they sign in.</p>'}
    <div class="tablewrap"><table><thead><tr><th>Privilege</th><th>The role gives</th>${fixed ? "" : "<th>For this person</th>"}<th>Result</th></tr></thead><tbody>${areas}${others}</tbody></table></div>
    <div class="actions"><button type="button" data-user="access-close">Close</button></div></div>`;
}

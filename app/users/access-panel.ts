/**
 * access-panel.ts
 *
 * What it does: the Access panel of one person on the Users page (DECISIONS 431): every privilege of their account type, whether their role gives it, a choice for this person (as the role, always on, always off), and the result with where it comes from: the role, or set for this person.
 * Who calls it: app/users/users-page.ts, under the person's row. Depends on: the exceptions rules (modules/30-privileges/exceptions.ts) and esc. Pure: the person and the saved roles in, HTML out.
 * Data flow: a choice is handled in app/users/users-events.ts (`user-exception`), which asks the server and reads the people again.
 *
 * UX: on and off are words, never colour alone; the source is always said; an Administrator and your own account are shown without choices, with the reason in words; each privilege's explanation is its hover text and is read out by a screen reader.
 */

import type { AccountType } from "../../modules/30-privileges/catalogue";
import { accessRows, type Exceptions } from "../../modules/30-privileges/exceptions";
import type { SavedPrivileges } from "../../modules/30-privileges/role-sets";
import { esc } from "../shared/pages";

export interface AccessPerson extends Exceptions { email: string; name: string }

export function accessPanelHtml(p: AccessPerson, type: AccountType, role: unknown, you: boolean, layers: (SavedPrivileges | undefined)[]): string {
  const { role: set, rows } = accessRows(type, role, p, ...layers);
  const fixed = set?.locked ? "An Administrator always holds every privilege, so it has no exceptions." : you ? "This is your own account. Another administrator can change what you can do." : "";
  const choice = (r: (typeof rows)[number]): string => fixed ? "" : `<select data-user-exc="${esc(p.email)}|${esc(r.privilege.id)}" aria-label="${esc(r.privilege.name)} for ${esc(p.name)}">
    <option value="role"${r.state === "role" ? " selected" : ""}>As the role</option><option value="on"${r.state === "on" ? " selected" : ""}>Always on</option><option value="off"${r.state === "off" ? " selected" : ""}>Always off</option></select>`;
  const body = rows.map((r) => `<tr><th scope="row" title="${esc(r.privilege.what)}"><b>${esc(r.privilege.name)}</b><div class="muted">${esc(r.privilege.area)}</div><span class="sr-only">${esc(r.privilege.what)}</span></th>
    <td>${r.fromRole ? "Yes" : '<span class="muted">No</span>'}</td>${fixed ? "" : `<td>${choice(r)}</td>`}
    <td>${r.on ? '<span class="pill ready">On</span>' : '<span class="pill off">Off</span>'} <span class="muted">${r.state === "role" ? `From the role${set ? `: ${esc(set.name)}` : ""}` : "Set for this person"}</span></td></tr>`).join("");
  return `<div class="us-access"><h3>What ${esc(p.name)} can do</h3>
    ${fixed ? `<p class="muted">${fixed}</p>` : '<p class="muted">The role gives the set. Change a line only where this person needs more or less than their role. It applies the next time they sign in.</p>'}
    <div class="tablewrap"><table><thead><tr><th>Privilege</th><th>The role gives it</th>${fixed ? "" : "<th>For this person</th>"}<th>Result</th></tr></thead><tbody>${body}</tbody></table></div>
    <div class="actions"><button type="button" data-user="access-close">Close</button></div></div>`;
}

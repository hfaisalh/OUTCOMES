/**
 * privileges-page.ts
 *
 * What it does: the roles screen (DECISIONS 428, 430), shown as the Privileges tab of the platform console (the standard roles of every organisation) and as the Roles tab of Users (one organisation's own). The menu holds the three account types only (Organisation, Partner, Funder). The chosen type shows one row a role, with a summary under each area of the app; a click opens the role in place, with a switch for each privilege, or for an area of the work three icons (view, edit, delete, DECISIONS 433 and 435), and the explanation of each shown on hover or focus. A changed role is marked and can be put back to its usual set. A role can be added (empty, from a starting point, or as a copy of another: DECISIONS 454), and a role added here, or any organisation role but the Administrator, can be renamed and removed.
 * Who calls it: app/platform/platform-page.ts and app/users/users-page.ts. Depends on: the catalogue and role sets (modules/30-privileges), and the shared switch. Pure: the screen state in, HTML out.
 * Data flow: the clicks and switches are handled in privileges-events.ts, which asks the server and draws again from its answer.
 *
 * UX: roles are rows, so more roles make the list longer and never wider; the areas are the fixed columns. An on or off is always a word or a switch position, never colour alone. The Administrator's switches are shown but cannot be moved, with the reason in words.
 */

import { LEVEL_WORDS, STEP_WORDS, STEPS, type AreaLevel, type AreaStep } from "../../modules/30-privileges/areas";
import { ACCOUNT_TYPES, ALWAYS, areasOf, privilegesOfType, type AccountType, type Privilege } from "../../modules/30-privileges/catalogue";
import { roleSetsOf, type RoleSet } from "../../modules/30-privileges/role-sets";
import { STARTER_GROUPS, startersOf } from "../../modules/30-privileges/starters";
import { esc } from "../shared/pages";
import { SQUARE_ICONS } from "../shared/square-button";
import { switchHtml } from "../shared/switch";
import type { PrivilegesUi } from "./privileges-ui";

// --- The level a role holds for one subject (an area of the work): none, view, edit or delete ---
const levelIn = (role: RoleSet, steps: Privilege[]): AreaLevel => [...STEPS].reverse().find((st) => steps.some((p) => p.ladder?.step === st && role.privileges.includes(p.id))) ?? "none";
const subjectsOf = (list: Privilege[]): string[] => [...new Set(list.filter((p) => p.ladder).map((p) => p.ladder!.subject))];
const STEP_ICON: Record<AreaStep, keyof typeof SQUARE_ICONS> = { view: "eye", edit: "pencil", delete: "bin" };

// --- The summary of one area for one role: its level when it is made of levels, else All, None, or how many ---
function summary(type: AccountType, role: RoleSet, area: string): string {
  const inArea = privilegesOfType(type).filter((p) => p.area === area);
  const subjects = subjectsOf(inArea);
  if (subjects.length > 0) {
    const levels = subjects.map((s) => levelIn(role, inArea.filter((p) => p.ladder?.subject === s)));
    if (levels.every((l) => l === "none")) return '<span class="muted">None</span>';
    if (levels.every((l) => l === levels[0])) return `<span class="pill ${levels[0] === "view" ? "blue" : "ready"}">${LEVEL_WORDS[levels[0]!]}</span>`;
    return `<span class="pill unrouted">Mixed</span>`;
  }
  const on = inArea.filter((p) => role.privileges.includes(p.id)).length;
  if (on === 0) return '<span class="muted">None</span>';
  return on === inArea.length ? `<span class="pill ready">${inArea.length === 1 ? "Yes" : "All"}</span>` : `<span class="pill unrouted">${on} of ${inArea.length}</span>`;
}

// --- The opened role: one card an area, one switch a privilege ---
function opened(type: AccountType, role: RoleSet): string {
  const all = privilegesOfType(type);
  // A privilege that is on or off: a switch, with its explanation on hover or focus.
  const switchLine = (p: Privilege): string => { const n = all.indexOf(p), tip = `pv-what-${n}`; return `<div class="pv-line">${switchHtml({ label: p.name, on: role.privileges.includes(p.id), id: `pv-sw-${n}`, disabled: role.locked, attrs: `data-priv-set="${esc(role.id)}|${esc(p.id)}" aria-describedby="${tip}"` })}<span class="pv-i" aria-hidden="true">i</span><span class="pv-what" id="${tip}" role="tooltip">${esc(p.what)}</span></div>`; };
  // An area of the work: three icons, view, edit and delete (DECISIONS 435). Each includes the ones before it, so the icons up to the level held are lit. The words show on hover or focus.
  const levelLine = (subject: string, steps: Privilege[]): string => {
    const level = levelIn(role, steps), name = steps[0]!.ladder!.name, at = STEPS.indexOf(level as AreaStep);
    const icons = STEPS.map((st, i) => {
      const p = steps.find((x) => x.ladder?.step === st), on = i <= at;
      const words = `${STEP_WORDS[st]}: ${p?.what ?? ""}`;
      return `<button type="button" class="pv-ic${on ? " on" : ""}${st === "delete" ? " del" : ""}" id="pv-lv-${subject}-${st}" data-priv-level="${esc(role.id)}|${esc(subject)}|${st}" data-now="${level}" aria-pressed="${on}" aria-label="${esc(`${name}, ${words}`)}" data-tip="${esc(words)}"${role.locked ? ' aria-disabled="true"' : ""}>${SQUARE_ICONS[STEP_ICON[st]]}</button>`;
    }).join("");
    return `<div class="pv-line pv-level" role="group" aria-label="${esc(name)}"><span class="pv-lname">${esc(name)}</span><span class="pv-lword muted">${LEVEL_WORDS[level]}</span><span class="pv-icons">${icons}</span></div>`;
  };
  const cards = areasOf(type).map((area) => {
    const inArea = all.filter((p) => p.area === area), subjects = subjectsOf(inArea);
    return `<div class="pv-area${subjects.length > 3 ? " pv-wide" : ""}"><h3>${esc(area)}</h3>${subjects.length > 3 ? '<div class="pv-levels">' : ""}${subjects.map((sub) => levelLine(sub, inArea.filter((p) => p.ladder?.subject === sub))).join("")}${subjects.length > 3 ? "</div>" : ""}${inArea.filter((p) => !p.ladder).map(switchLine).join("")}</div>`;
  }).join("");
  const note = role.locked ? '<p class="muted">The Administrator always holds every privilege, so nobody can be locked out.</p>' : "";
  const reset = role.changed ? `<button type="button" data-priv="reset" data-role="${esc(role.id)}">Put back to its usual privileges</button>` : "";
  // Rule (DECISIONS 454): a role added here can be renamed and removed, and so can any organisation role but the Administrator.
  const own = role.editable ? `<div class="pv-own"><label class="wf-field"><span>Name of this role</span><input id="pv-rename" value="${esc(role.name)}" maxlength="40" autocomplete="off"></label><button type="button" data-priv="rename" data-role="${esc(role.id)}">Save the name</button><button type="button" class="danger" data-priv="remove" data-role="${esc(role.id)}" data-name="${esc(role.name)}">Remove this role</button></div>` : "";
  return `<div class="pv-open"><div class="pv-bar"><b>Privileges of ${esc(role.name)}</b>${reset}</div>${note}<div class="pv-areas">${cards}</div>${own}</div>`;
}

function roleRow(type: AccountType, role: RoleSet, open: boolean): string {
  const total = privilegesOfType(type).length;
  const marks = `${role.locked ? '<span class="pill blue">Always everything</span>' : ""}${role.own ? '<span class="pill blue">Added here</span>' : ""}${role.changed ? '<span class="pill unrouted">Changed</span>' : ""}`;
  return `<div class="pv-role"><button type="button" class="pv-row" data-priv="open" data-role="${esc(role.id)}" aria-expanded="${open}">
    <span class="pv-name"><span class="pv-chev" aria-hidden="true">›</span>${esc(role.name)} ${marks}</span>
    ${areasOf(type).map((a) => `<span class="pv-sum">${summary(type, role, a)}</span>`).join("")}<span class="pv-count muted">${role.privileges.length} of ${total}</span></button>${open ? opened(type, role) : ""}</div>`;
}

// --- The form to add a role: its name, and where it starts from (DECISIONS 454) ---
// A starting point's value begins "start:", so it is never taken for a role to copy.
function addForm(type: AccountType, roles: RoleSet[], typeName: string): string {
  const starters = startersOf(type);
  const groups = STARTER_GROUPS.map((g) => { const list = starters.filter((s) => s.group === g.id); return list.length ? `<optgroup label="${esc(g.name)}">${list.map((s) => `<option value="start:${esc(s.id)}" data-what="${esc(s.what)}">${esc(s.name)}</option>`).join("")}</optgroup>` : ""; }).join("");
  const copies = roles.filter((r) => !r.locked);
  const copy = copies.length ? `<optgroup label="Copy one of your roles">${copies.map((r) => `<option value="${esc(r.id)}" data-what="Starts with everything ${esc(r.name)} holds now. Changing one later does not change the other.">${esc(r.name)}</option>`).join("")}</optgroup>` : "";
  const lead = starters.length ? "Name the role in your own words, then choose what kind of work this person does. That fills in the areas of the work, and you can change any of them afterwards." : "Name the role, then set what it can do.";
  return `<div class="pv-add" role="group" aria-labelledby="pv-add-h"><h3 id="pv-add-h">Add ${/^[aeiou]/i.test(typeName) ? "an" : "a"} ${esc(typeName.toLowerCase())} role</h3><p class="muted">${lead}</p>
  <div class="pv-add-row"><label class="wf-field"><span>Name</span><input id="pv-new-name" maxlength="40" autocomplete="off" placeholder="${starters.length ? "Such as Programme officer" : ""}"></label>
    <label class="wf-field"><span>Start from</span><select id="pv-new-from" aria-describedby="pv-new-what"><option value="" data-what="Holds nothing until you set it.">Start empty</option>${groups}${copy}</select></label>
    <div class="actions"><button type="button" class="primary" data-priv="add">Add the role</button><button type="button" data-priv="add-cancel">Cancel</button></div></div>
  <p class="pv-add-what muted" id="pv-new-what" role="status">Holds nothing until you set it.</p></div>`;
}

export function privilegesHtml(ui: PrivilegesUi): string {
  if (!ui.loaded) return `${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}<div class="card empty">Loading the privileges.</div>`;
  const org = ui.scope === "org";
  const layers = org ? [ui.below, ui.saved] : [ui.saved];
  const type = ACCOUNT_TYPES.find((t) => t.id === ui.type) ?? ACCOUNT_TYPES[0]!;
  const roles = roleSetsOf(type.id, ...layers), areas = areasOf(type.id);
  const menu = ACCOUNT_TYPES.map((t) => `<button type="button" class="pv-type${t.id === type.id ? " on" : ""}" data-priv="type" data-type="${t.id}" aria-pressed="${t.id === type.id}"><b>${esc(t.name)}</b><small>${roleSetsOf(t.id, ...layers).length === 1 ? "1 role" : `${roleSetsOf(t.id, ...layers).length} roles`}</small></button>`).join("");
  // Rule (DECISIONS 454): an organisation with only its Administrator is told what to do next, in words.
  const onlyAdmin = type.id === "organisation" && roles.length === 1 && !ui.adding ? '<div class="note" role="status">The Administrator is the only role an organisation must have. Add a role for each kind of work your people do: press <b>Add a role</b>, name it in your own words, and choose a starting point.</div>' : "";
  const how = org ? "Click a role to set what it can do in this organisation, rename it or remove it, or add a role of your own. Only the Administrator is fixed. A change reaches a person the next time they sign in." : "Click a role to set what it can do. A change reaches a person the next time they sign in, in every organisation that has not set the role itself.";
  return `${ui.message ? `<div class="note" role="status">${esc(ui.message)}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    <div class="pv" data-priv-scope="${ui.scope}"><nav class="card pv-types" aria-label="Account types">${menu}</nav>
    <div><section class="card" aria-labelledby="pv-h"><div class="pf-head"><h2 id="pv-h">${esc(type.name)} roles</h2>${ui.adding ? "" : '<button type="button" class="primary" data-priv="add-open">Add a role</button>'}</div>
      <p class="muted">${esc(type.who)} ${how}</p>${ui.adding ? addForm(type.id, roles, type.name) : ""}${onlyAdmin}
      <div class="pv-list" style="--pv-n:${areas.length}"><div class="pv-cols" aria-hidden="true"><span>Role</span>${areas.map((a) => `<span>${esc(a)}</span>`).join("")}</div>
        ${roles.map((r) => roleRow(type.id, r, r.id === ui.open)).join("")}</div></section>
    <section class="card pv-always" aria-labelledby="pv-ah"><h2 id="pv-ah">Always, whatever the role</h2>
      <ul>${ALWAYS[type.id].what.map((w) => `<li>${esc(w)}</li>`).join("")}<li>${org ? "Every change made here is kept in this organisation's history, with who made it and when." : "Every change made here is written to Platform activity, with who made it and when."}</li></ul></section></div></div>`;
}

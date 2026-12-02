/**
 * platform-page.ts
 *
 * What it does: the platform console (DECISIONS 336, 337), in four tabs (Organisations, Privileges from DECISIONS 428, Links from DECISIONS 436, and Activity from DECISIONS 429), opened from the Platform settings button, for platform administrators only. It is not inside any organisation, so it shows no gift, beneficiary or donor: only the organisations with their counts, health and settings. It lists them, opens one's details (its people, its name and kind), switches a feature for one, makes a new organisation with its first administrator, shows the platform's own activity and its platform administrators, and opens an organisation.
 * Who calls it: app/main.ts, when the session is in the platform place. Depends on: the feature registry (modules/20-platform/features.ts), the switch component and the types in app/shared/api.ts. Pure: it takes the screen state and returns HTML.
 * Data flow: the buttons are handled in app/platform/platform-events.ts, which asks the server and draws again from its answer.
 * Rule: its buttons are marked data-plat and its fields plat-, never pf-, which belongs to the partner window and reacts to clicks anywhere on the page (DECISIONS 376).
 * UX: one table of the organisations, a test organisation marked in words as well as colour, every feature switch with its name beside it, and one panel at a time for details or for making an organisation.
 */

import { introHtml } from "../shared/intro";
import { FEATURES } from "../../modules/20-platform/features";
import type { PlatformLogEntry, PlatformOrg } from "../shared/api";
import { shortDateTime } from "../shared/dates";
import { inviteCardHtml, type Invite } from "../users/invite";
import { signInLink } from "../users/users-page";
import { switchHtml } from "../shared/switch";
import { platformDashboardHtml } from "./platform-dashboard";
import { linksHtml } from "./links-page";
import { linksUi } from "./links-ui";
import { privilegesHtml } from "./privileges-page";
import { privilegesUi } from "./privileges-ui";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export interface Detail { id: string; people: { email: string; name: string; role: string }[]; loaded: boolean }
export interface PlatformUi { world: string[]; worldBusy: boolean; tab: "orgs" | "privileges" | "links" | "activity"; orgs: PlatformOrg[]; message: string; error: string; creating: boolean; invite: Invite | null; loaded: boolean; detail: Detail | null; log: PlatformLogEntry[]; admins: { email: string; name: string }[] }
export const noPlatformUi = (): PlatformUi => ({ world: [], worldBusy: false, tab: "orgs", orgs: [], message: "", error: "", creating: false, invite: null, loaded: false, detail: null, log: [], admins: [] });

const when = (iso: string): string => (iso === "" ? '<span class="muted">Never</span>' : esc(shortDateTime(iso)));
const names = (o: PlatformOrg): string => `<b>${esc(o.name)}</b>${o.name === o.id ? "" : `<div class="muted">${esc(o.id)}</div>`}`;

const row = (o: PlatformOrg, open: boolean): string => `<tr${open ? ' class="on"' : ""}><th scope="row">${names(o)}</th>
  <td>${o.kind === "test" ? '<span class="pill review">Sandbox</span>' : '<span class="pill ready">Production</span>'}</td>
  <td class="num">${o.gifts}</td><td class="num">${o.users}</td><td class="num">${o.partners}</td>
  <td>${when(o.lastPickup)}</td><td>${when(o.lastRun)}</td>
  <td class="pf-btns"><button type="button" data-plat="details" data-org="${esc(o.id)}" aria-expanded="${open}">Details</button> <button type="button" class="primary" data-action="switch-org" data-org="${esc(o.id)}">Open</button></td></tr>`;

function detail(o: PlatformOrg, d: Detail): string {
  const people = !d.loaded ? '<div class="muted">Loading.</div>' : d.people.length === 0 ? '<div class="muted">No one has an account here yet.</div>' : `<table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>${d.people.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.email)}</td><td>${esc(p.role)}</td></tr>`).join("")}</tbody></table>`;
  return `<section class="card pf-detail" aria-labelledby="pf-dh"><div class="pf-head"><h2 id="pf-dh">${esc(o.name)} <span class="muted">${esc(o.id)}</span></h2><button type="button" data-plat="close">Close</button></div>
    <div class="pf-two"><div><h3>Name and kind</h3>
      <label class="wf-field"><span>Name</span><input id="plat-dname" value="${esc(o.name)}" autocomplete="off"></label>
      <label class="wf-field"><span>Kind</span><select id="plat-dkind"><option value="production"${o.kind === "production" ? " selected" : ""}>Production: real data</option><option value="test"${o.kind === "test" ? " selected" : ""}>Sandbox: invented data only</option></select></label>
      <p class="muted">Sample data can only be loaded in a sandbox.</p>
      <div class="actions"><button class="primary" type="button" data-plat="save" data-org="${esc(o.id)}">Save</button></div></div>
      <div><h3>Features</h3><div class="pf-feats">${FEATURES.map((f) => `<div>${switchHtml({ label: f.label, on: o.features[f.id] === true, attrs: `data-plat-feature="${esc(o.id)}|${esc(f.id)}"`, hint: f.what })}</div>`).join("")}</div>
        <p class="muted">A feature switched off is hidden from this organisation and changes none of its data.</p></div></div>
    <h3>People with an account</h3>${people}</section>`;
}

const form = (): string => `<form class="card pf-form" data-plat="create-form" aria-labelledby="pf-ch"><h2 id="pf-ch">Make an organisation</h2>
  <p class="muted">It starts empty, with its first administrator. Give the administrator a temporary password (12 or more characters) and tell them to keep it private.</p>
  <div class="pf-grid">
    <label class="wf-field"><span>Short code</span><input id="plat-id" autocomplete="off" placeholder="for example alpha" required></label>
    <label class="wf-field"><span>Name</span><input id="plat-name" autocomplete="off" placeholder="Alpha Welfare Trust" required></label>
    <label class="wf-field"><span>Kind</span><select id="plat-kind"><option value="production">Production: real data</option><option value="test">Sandbox: invented data only</option></select></label>
    <label class="wf-field"><span>First administrator's name</span><input id="plat-aname" autocomplete="off" required></label>
    <label class="wf-field"><span>Their email</span><input id="plat-aemail" type="email" autocomplete="off" required></label>
    <label class="wf-field"><span>Temporary password</span><input id="plat-apass" type="password" autocomplete="new-password" required></label>
  </div>
  <div class="actions"><button class="primary" type="button" data-plat="create">Make the organisation</button><button type="button" data-plat="cancel">Cancel</button></div></form>`;

export function platformPage(ui: PlatformUi): string {
  const open = ui.detail ? ui.orgs.find((o) => o.id === ui.detail?.id) : undefined;
  const log = ui.log.length === 0 ? '<div class="empty">No platform activity yet.</div>' : `<ul class="pf-log">${ui.log.map((e) => `<li><span class="muted">${esc(shortDateTime(e.at))}</span> <b>${esc(e.by)}</b> ${esc(e.note)}</li>`).join("")}</ul>`;
  // The two tabs of the console (DECISIONS 428): the organisations, and what each role can do.
  const tab = (id: PlatformUi["tab"], label: string): string => `<button type="button" role="tab" aria-selected="${ui.tab === id}" class="${ui.tab === id ? "on" : ""}" data-plat="tab" data-tab="${id}">${label}</button>`;
  const head = `<h1>Platform settings</h1>
    ${introHtml(`The organisations on OUTCOMES. This is outside any organisation, so it shows no gifts, beneficiaries or donors, only counts, health and settings. Open an organisation to work in it.`)}
    <nav class="tabs us-tabs" role="tablist" aria-label="Platform settings">${tab("orgs", "Organisations")}${tab("privileges", "Privileges")}${tab("links", "Links")}${tab("activity", "Activity")}</nav>`;
  if (ui.tab === "links") return head + linksHtml(linksUi);
  if (ui.tab === "privileges") return head + privilegesHtml(privilegesUi);
  // Rule (DECISIONS 429): the platform's own activity and its administrators have their own tab, so the Organisations tab ends at the organisations.
  if (ui.tab === "activity") return `${head}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}<div class="pf-two2"><section class="card" aria-labelledby="pf-lh"><h2 id="pf-lh">Platform activity</h2>${log}</section>
      <section class="card" aria-labelledby="pf-ah"><h2 id="pf-ah">Platform administrators</h2>${ui.admins.length === 0 ? '<div class="empty">None found.</div>' : `<ul class="pf-admins">${ui.admins.map((a) => `<li><b>${esc(a.name)}</b> <span class="muted">${esc(a.email)}</span></li>`).join("")}</ul>`}<p class="muted">A platform administrator is made from a computer with the create-account command, never from this screen.</p></section></div>`;
  return `${head}
    ${ui.message ? `<div class="note" role="status">${esc(ui.message)}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    ${ui.invite ? inviteCardHtml(ui.invite, signInLink(), "data-plat") : ""}
    ${ui.loaded ? platformDashboardHtml(ui.orgs) : ""}
    <div class="card"><div class="pf-head"><h2>Organisations <span class="muted">(${ui.orgs.length})</span></h2><span class="actions"><button type="button" data-plat="world"${ui.worldBusy ? " disabled" : ""} title="Two sandboxes filled with invented data: a funding organisation and its super partner, with gifts at every stage">${ui.worldBusy ? "Making the test world…" : "Make a test world"}</button><button class="primary" type="button" data-plat="new">Make an organisation</button></span></div>
      ${ui.world.length ? `<ol class="pf-world" aria-live="polite">${ui.world.map((w) => `<li>${esc(w)}</li>`).join("")}</ol>` : ""}
      ${!ui.loaded ? '<div class="empty">Loading the organisations.</div>' : ui.orgs.length === 0 ? '<div class="empty">No organisation yet.</div>' : `<div class="tablewrap"><table class="pf-table"><thead><tr><th>Organisation</th><th>Kind</th><th class="num">Gifts</th><th class="num">People</th><th class="num">Partners</th><th>Last CRM pick-up</th><th>Last automatic run</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${ui.orgs.map((o) => row(o, o.id === ui.detail?.id)).join("")}</tbody></table></div>`}</div>
    ${ui.detail && open ? detail(open, ui.detail) : ""}${ui.creating ? form() : ""}`;
}

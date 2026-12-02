/**
 * platform-page.ts
 *
 * What it does: the platform console (DECISIONS 336, 337), in four tabs (Organisations, Privileges from DECISIONS 428, Links from DECISIONS 436, and Activity from DECISIONS 429), opened from the Platform settings button, for platform administrators only. It is not inside any organisation, so it shows no gift, beneficiary or donor: only the organisations with their counts, health and settings. It lists them, opens one's details (its people, its name and kind), switches a feature for one, makes a new organisation with its first administrator, shows the platform's own activity and its platform administrators, and opens an organisation.
 * Who calls it: app/main.ts, when the session is in the platform place. Depends on: the feature registry (modules/20-platform/features.ts), the switch component and the types in app/shared/api.ts. Pure: it takes the screen state and returns HTML.
 * Data flow: the buttons are handled in app/platform/platform-events.ts, which asks the server and draws again from its answer.
 * Rule: its buttons are marked data-plat and its fields plat-, never pf-, which belongs to the partner window and reacts to clicks anywhere on the page (DECISIONS 376).
 * UX: one table of the organisations with their figures (DECISIONS 441), the totals as short tiles above it, a test organisation marked in words as well as colour, every feature switch with its name beside it, and one panel at a time for details or for making an organisation.
 */

import { introHtml } from "../shared/intro";
import { FEATURES } from "../../modules/20-platform/features";
import type { PlatformLogEntry, PlatformOrg } from "../shared/api";
import { shortDateTime } from "../shared/dates";
import { inviteCardHtml, type Invite } from "../users/invite";
import { signInLink } from "../users/users-page";
import { switchHtml } from "../shared/switch";
import { FIGURE_HEADS, figureCells, platformTilesHtml, TOTALS_NOTE } from "./platform-dashboard";
import { linksHtml } from "./links-page";
import { linksUi } from "./links-ui";
import { privilegesHtml } from "./privileges-page";
import { privilegesUi } from "./privileges-ui";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export interface Detail { id: string; people: { email: string; name: string; role: string }[]; loaded: boolean; delError?: string /* why a delete was refused, shown beside its button */ }
export interface PlatformUi { kind?: "all" | "production" | "test"; /* the Organisations list shows all, production only or sandboxes only (DECISIONS 447) */ world: string[]; worldBusy: boolean; tab: "orgs" | "privileges" | "links" | "activity"; orgs: PlatformOrg[]; message: string; error: string; creating: boolean; invite: Invite | null; loaded: boolean; detail: Detail | null; log: PlatformLogEntry[]; admins: { email: string; name: string }[] }
export const noPlatformUi = (): PlatformUi => ({ world: [], worldBusy: false, tab: "orgs", orgs: [], message: "", error: "", creating: false, invite: null, loaded: false, detail: null, log: [], admins: [] });

const when = (iso: string): string => (iso === "" ? '<span class="muted">Never</span>' : esc(shortDateTime(iso)));
// Rule (DECISIONS 448): the short code is a backend key, so the list shows the name only. It is in the details, for linking a super partner.
const names = (o: PlatformOrg): string => `<b>${esc(o.name)}</b>`;

// Rule (DECISIONS 441): one row an organisation, in one table: what it is, its figures, when it was last used, and its buttons. The last automatic run is in its details.
const row = (o: PlatformOrg, open: boolean): string => `<tr${open ? ' class="on"' : ""}><th scope="row">${names(o)} ${o.kind === "test" ? '<span class="pill review">Sandbox</span>' : '<span class="pill ready">Production</span>'}</th>
  ${figureCells(o)}<td>${when(o.lastPickup)}</td>
  <td class="pf-btns"><button type="button" data-plat="details" data-org="${esc(o.id)}" aria-expanded="${open}">Details</button> <button type="button" class="primary" data-action="switch-org" data-org="${esc(o.id)}">Open</button></td></tr>`;

function detail(o: PlatformOrg, d: Detail): string {
  const people = !d.loaded ? '<div class="muted">Loading.</div>' : d.people.length === 0 ? '<div class="muted">No one has an account here yet.</div>' : `<table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>${d.people.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.email)}</td><td>${esc(p.role)}</td></tr>`).join("")}</tbody></table>`;
  return `<section class="card pf-detail" aria-labelledby="pf-dh"><div class="pf-head"><h2 id="pf-dh">${esc(o.name)}</h2><button type="button" data-plat="close">Close</button></div>
    <div class="pf-two"><div><h3>Name and kind</h3>
      <label class="wf-field"><span>Name</span><input id="plat-dname" value="${esc(o.name)}" autocomplete="off"></label>
      <label class="wf-field"><span>Kind</span><select id="plat-dkind"><option value="production"${o.kind === "production" ? " selected" : ""}>Production: real data</option><option value="test"${o.kind === "test" ? " selected" : ""}>Sandbox: invented data only</option></select></label>
      <p class="muted">Sample data can only be loaded in a sandbox.</p>
      <p class="muted">Last automatic run: ${when(o.lastRun)}</p>
      <p class="muted" title="Only needed when another organisation asks this one to be its super partner: they type this code in the Super partner popup.">Organisation code: <b>${esc(o.id)}</b></p>
      <div class="actions"><button class="primary" type="button" data-plat="save" data-org="${esc(o.id)}">Save</button></div></div>
      <div><h3>Features</h3><div class="pf-feats">${FEATURES.map((f) => `<div>${switchHtml({ label: f.label, on: o.features[f.id] === true, attrs: `data-plat-feature="${esc(o.id)}|${esc(f.id)}"`, hint: f.what })}</div>`).join("")}</div>
        <p class="muted">A feature switched off is hidden from this organisation and changes none of its data.</p></div></div>
    <h3>People with an account</h3>${people}${removal(o, d.delError)}</section>`;
}

// Rule (DECISIONS 440): only a sandbox can be deleted here, with the word DELETE typed. A test world goes in one step: the sandboxes that are its super partners can go with it.
function removal(o: PlatformOrg, refused?: string): string {
  if (o.kind !== "test") return `<h3>Delete</h3><p class="muted">A production organisation cannot be deleted here. To remove a sandbox, it must be marked as a sandbox above.</p>`;
  const linked = o.linked ?? [];
  return `<div class="pf-danger"><h3>Delete this sandbox</h3>
    <p class="muted">Removes <b>${esc(o.name)}</b> with everything in it: its gifts, records, people and history. It cannot be undone.</p>
    ${linked.length ? `<label class="pf-check"><input type="checkbox" id="plat-del-linked" checked> Also delete the sandbox${linked.length === 1 ? "" : "es"} that ${linked.length === 1 ? "is its super partner" : "are its super partners"}: ${linked.map((x) => esc(x.name)).join(", ")}</label>` : ""}
    <div class="pf-del"><label class="wf-field"><span>Type <b>DELETE</b> to confirm</span><input id="plat-del" autocomplete="off"></label><button type="button" class="danger" data-plat="delete" data-org="${esc(o.id)}">Delete the sandbox</button></div>${refused ? `<div class="note warnnote" role="alert">${esc(refused)}</div>` : ""}</div>`;
}

const form = (): string => `<form class="card pf-form" data-plat="create-form" aria-labelledby="pf-ch"><h2 id="pf-ch">Make an organisation</h2>
  <p class="muted">It starts empty, with its first administrator. Give the administrator a temporary password (12 or more characters) and tell them to keep it private.</p>
  <div class="pf-grid">
    <label class="wf-field"><span>Name</span><input id="plat-name" autocomplete="off" placeholder="Alpha Welfare Trust" required></label>
    <label class="wf-field"><span>Kind</span><select id="plat-kind"><option value="production">Production: real data</option><option value="test">Sandbox: invented data only</option></select></label>
    <label class="wf-field"><span>First administrator's name</span><input id="plat-aname" autocomplete="off" required></label>
    <label class="wf-field"><span>Their email</span><input id="plat-aemail" type="email" autocomplete="off" required></label>
    <label class="wf-field"><span>Temporary password</span><input id="plat-apass" type="password" autocomplete="new-password" required></label>
  </div>
  <div class="actions"><button class="primary" type="button" data-plat="create">Make the organisation</button><button type="button" data-plat="cancel">Cancel</button></div></form>`;

// Rule (DECISIONS 447): the list can show every organisation, production only or sandboxes only. The tiles above keep counting production only, whatever is shown.
const shownOrgs = (ui: PlatformUi): PlatformOrg[] => ui.orgs.filter((o) => (ui.kind ?? "all") === "all" || (o.kind === "test") === (ui.kind === "test"));
function kindFilter(ui: PlatformUi): string {
  const n = (test: boolean): number => ui.orgs.filter((o) => (o.kind === "test") === test).length, now = ui.kind ?? "all";
  const btn = (id: NonNullable<PlatformUi["kind"]>, label: string, count: number): string => `<button type="button" class="${now === id ? "on" : ""}" aria-pressed="${now === id}" data-plat="kind" data-kind="${id}">${label} <span class="muted">${count}</span></button>`;
  return `<div class="seg pf-kind" role="group" aria-label="Show">${btn("all", "All", ui.orgs.length)}${btn("production", "Production", n(false))}${btn("test", "Sandbox", n(true))}</div>`;
}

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
    ${ui.creating ? form() : ""}
    <div class="card pfd"><div class="pf-head"><h2 title="${TOTALS_NOTE}">Organisations <span class="muted">(${ui.orgs.length})</span> <span class="pv-i" aria-hidden="true">i</span><span class="sr-only">${TOTALS_NOTE}</span></h2><span class="actions"><button type="button" data-plat="world"${ui.worldBusy ? " disabled" : ""} title="Two sandboxes filled with invented data: a funding organisation and its super partner, with gifts at every stage">${ui.worldBusy ? "Making the test world…" : "Make a test world"}</button><button class="primary" type="button" data-plat="new">Make an organisation</button></span></div>
      ${ui.world.length ? `<ol class="pf-world" aria-live="polite">${ui.world.map((w) => `<li>${esc(w)}</li>`).join("")}</ol>` : ""}
      ${ui.loaded ? platformTilesHtml(ui.orgs) : ""}
      ${ui.loaded && ui.orgs.length ? kindFilter(ui) : ""}
      ${!ui.loaded ? '<div class="empty">Loading the organisations.</div>' : ui.orgs.length === 0 ? '<div class="empty">No organisation yet.</div>' : `<div class="tablewrap"><table class="pf-table"><thead><tr><th>Organisation</th>${FIGURE_HEADS}<th>Last CRM pick-up</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${shownOrgs(ui).map((o) => row(o, o.id === ui.detail?.id)).join("") || '<tr><td colspan="11" class="muted">No organisation of this kind.</td></tr>'}</tbody></table></div>`}</div>
    ${ui.detail && open ? detail(open, ui.detail) : ""}`; // Rule: the form to make an organisation opens above the list, beside the button that asked for it, never below the table out of sight
}

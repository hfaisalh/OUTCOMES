/**
 * platform-page.ts
 *
 * What it does: the platform console (DECISIONS 336, 337), in four tabs (Organisations, Privileges from DECISIONS 428, Links from DECISIONS 436, and Activity from DECISIONS 429), opened from the Platform settings button, for platform administrators only. It is not inside any organisation, so it shows no gift, beneficiary or donor: only the organisations with their counts, health and settings. It lists them, opens one's details (its people, its name and kind), switches a feature for one, makes a new organisation with its first administrator, shows the platform's own activity and its platform administrators, and opens an organisation.
 * Who calls it: app/main.ts, when the session is in the platform place. Depends on: the feature registry (modules/20-platform/features.ts), the switch component and the types in app/shared/api.ts. Pure: it takes the screen state and returns HTML.
 * Data flow: the buttons are handled in app/platform/platform-events.ts, which asks the server and draws again from its answer.
 * Rule: its buttons are marked data-plat and its fields plat-, never pf-, which belongs to the partner window and reacts to clicks anywhere on the page (DECISIONS 376).
 * UX: one table of the organisations with their figures (DECISIONS 441), the totals as short tiles above it, a test organisation marked in words as well as colour, every feature switch with its name beside it, and one panel at a time for details or for making an organisation.
 */

import { kindLabel, ORG_KINDS, type OrgKind } from "../../modules/20-platform/org-kinds";
import { ORG_RELATIONS, relationLabel, relationOf } from "../../modules/20-platform/org-relations";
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
export interface Detail { id: string; people: { email: string; name: string; role: string }[]; loaded: boolean; delError?: string /* why a delete was refused, shown beside its button */; goLive?: boolean /* the Make this stage live question is open (DECISIONS 469) */ }
export interface PlatformUi { kind?: "all" | OrgKind; /* the Organisations list shows all, production only or sandboxes only (DECISIONS 447) */ world: string[]; worldBusy: boolean; tab: "orgs" | "privileges" | "links" | "activity"; orgs: PlatformOrg[]; message: string; error: string; creating: boolean; invite: Invite | null; loaded: boolean; detail: Detail | null; log: PlatformLogEntry[]; admins: { email: string; name: string }[] }
export const noPlatformUi = (): PlatformUi => ({ world: [], worldBusy: false, tab: "orgs", orgs: [], message: "", error: "", creating: false, invite: null, loaded: false, detail: null, log: [], admins: [] });

const when = (iso: string): string => (iso === "" ? '<span class="muted">Never</span>' : esc(shortDateTime(iso)));
// Rule (DECISIONS 448): the short code is a backend key, so the list shows the name only. It is in the details, for linking a super partner.
const names = (o: PlatformOrg): string => `<b>${esc(o.name)}</b>`;

// Rule (DECISIONS 441): one row an organisation, in one table: what it is, its figures, when it was last used, and its buttons. The last automatic run is in its details.
const row = (o: PlatformOrg, open: boolean): string => `<tr${open ? ' class="on"' : ""}><th scope="row">${names(o)} ${kindPill(o.kind)} ${relationPill(o)}</th>
  ${figureCells(o)}<td>${when(o.lastPickup)}</td>
  <td class="pf-btns"><button type="button" data-plat="details" data-org="${esc(o.id)}" aria-expanded="${open}">Details</button> <button type="button" class="primary" data-action="switch-org" data-org="${esc(o.id)}">Open</button></td></tr>`;

function detail(o: PlatformOrg, d: Detail): string {
  const people = !d.loaded ? '<div class="muted">Loading.</div>' : d.people.length === 0 ? '<div class="muted">No one has an account here yet.</div>' : `<table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>${d.people.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.email)}</td><td>${esc(p.role)}</td></tr>`).join("")}</tbody></table>`;
  return `<section class="card pf-detail" aria-labelledby="pf-dh"><div class="pf-head"><h2 id="pf-dh">${esc(o.name)}</h2><button type="button" data-plat="close">Close</button></div>
    <div class="pf-two"><div><h3>Name and kind</h3>
      <label class="wf-field"><span>Name</span><input id="plat-dname" value="${esc(o.name)}" autocomplete="off"></label>
      ${o.kind === "production" ? `<label class="wf-field"><span>Kind</span><select id="plat-dkind">${kindChoices(o.kind)}</select></label>` : `<input type="hidden" id="plat-dkind" value="${o.kind}"><div class="wf-field"><span>Kind</span><div>${kindPill(o.kind)}</div></div>`}
      <p class="muted">${o.kind === "test" ? "A sandbox holds invented data, so it never becomes a Stage or a Live organisation. Sample data can only be loaded here." : o.kind === "stage" ? "A Stage holds real data and the real setup. Nothing leaves it: no message to a donor, nothing reported back to the CRM." : "Live: real data, in use. It can be moved back to Stage."}</p>
      <label class="wf-field"><span>Internal or external</span><select id="plat-drel">${relationChoices(relationOf(o.relation))}</select></label>
      <p class="muted">Last automatic run: ${when(o.lastRun)}</p>
      <p class="muted" title="Only needed when another organisation asks this one to be its super partner: they type this code in the Super partner popup.">Organisation code: <b>${esc(o.id)}</b></p>
      <div class="actions"><button class="primary" type="button" data-plat="save" data-org="${esc(o.id)}">Save</button></div></div>
      <div><h3>Features</h3><div class="pf-feats">${FEATURES.map((f) => `<div>${switchHtml({ label: f.label, on: o.features[f.id] === true, attrs: `data-plat-feature="${esc(o.id)}|${esc(f.id)}"`, hint: f.what })}</div>`).join("")}</div>
        <p class="muted">A feature switched off is hidden from this organisation and changes none of its data.</p></div></div>
    ${o.kind === "stage" ? goLive(o, d.goLive === true) : ""}
    <h3>People with an account</h3>${people}${removal(o, d.delError)}</section>`;
}

// --- Internal or external (DECISIONS 501) ---
// Internal is said with a pill; External is the ordinary case and is said only in the details, so the list stays quiet.
const relationPill = (o: PlatformOrg): string => (relationOf(o.relation) === "internal" ? `<span class="pill" title="One of our own offices or sister organisations">${relationLabel("internal")}</span>` : "");
const relationChoices = (now: string): string => ORG_RELATIONS.map((r) => `<option value="${r.id}"${r.id === now ? " selected" : ""}>${r.label}: ${r.what}</option>`).join("");

// --- The three states (DECISIONS 469) ---
const kindPill = (k: OrgKind): string => `<span class="pill ${k === "test" ? "review" : k === "stage" ? "stage" : "ready"}">${kindLabel(k)}</span>`;
// Only the moves the rule allows are offered: a sandbox stays a sandbox, a Stage goes live by its own button, and Live may go back to Stage.
const kindChoices = (k: OrgKind): string => ORG_KINDS.filter((x) => x.id === k || (k === "production" && x.id === "stage")).map((x) => `<option value="${x.id}"${x.id === k ? " selected" : ""}>${x.label}: ${x.what}</option>`).join("");
// Making a Stage live asks in the panel first, and only the Yes button does it.
function goLive(o: PlatformOrg, asking: boolean): string {
  return `<div class="pf-golive"><h3>Make this stage live</h3>
    <p class="muted">The organisation goes live as it is: its setup, people, partners, gifts and records all stay. Nothing is copied and nothing is rebuilt. From then on donor messages can be sent and delivery can be reported back to the CRM. Remove any trial gifts you do not want first.</p>
    ${asking ? `<div class="note warnnote" role="alertdialog" aria-label="Please confirm"><span>Make <b>${esc(o.name)}</b> live now, with everything in it?</span> <span class="actions"><button type="button" class="primary" data-plat="go-live-yes" data-org="${esc(o.id)}">Yes, make it live</button> <button type="button" data-plat="go-live-no">Cancel</button></span></div>` : `<button type="button" data-plat="go-live" data-org="${esc(o.id)}">Make this stage live</button>`}</div>`;
}

// Rule (DECISIONS 440): only a sandbox can be deleted here, with the word DELETE typed. A test world goes in one step: the sandboxes that are its super partners can go with it.
function removal(o: PlatformOrg, refused?: string): string {
  if (o.kind !== "test") return `<h3>Delete</h3><p class="muted">A ${kindLabel(o.kind)} organisation holds real data, so it cannot be deleted here.</p>`;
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
    <label class="wf-field"><span>Kind</span><select id="plat-kind">${ORG_KINDS.map((k) => `<option value="${k.id}"${k.id === "stage" ? " selected" : ""}>${k.label}: ${k.what}</option>`).join("")}</select></label>
    <label class="wf-field"><span>Internal or external</span><select id="plat-rel">${relationChoices("external")}</select></label>
    <label class="wf-field"><span>First administrator's name</span><input id="plat-aname" autocomplete="off" required></label>
    <label class="wf-field"><span>Their email</span><input id="plat-aemail" type="email" autocomplete="off" required></label>
    <label class="wf-field"><span>Temporary password</span><input id="plat-apass" type="password" autocomplete="new-password" required></label>
  </div>
  <div class="actions"><button class="primary" type="button" data-plat="create">Make the organisation</button><button type="button" data-plat="cancel">Cancel</button></div></form>`;

// Rule (DECISIONS 447): the list can show every organisation, production only or sandboxes only. The tiles above keep counting production only, whatever is shown.
const shownOrgs = (ui: PlatformUi): PlatformOrg[] => ui.orgs.filter((o) => (ui.kind ?? "all") === "all" || o.kind === ui.kind);
function kindFilter(ui: PlatformUi): string {
  const n = (k: OrgKind): number => ui.orgs.filter((o) => o.kind === k).length, now = ui.kind ?? "all";
  const btn = (id: NonNullable<PlatformUi["kind"]>, label: string, count: number): string => `<button type="button" class="${now === id ? "on" : ""}" aria-pressed="${now === id}" data-plat="kind" data-kind="${id}">${label} <span class="muted">${count}</span></button>`;
  return `<div class="seg pf-kind" role="group" aria-label="Show">${btn("all", "All", ui.orgs.length)}${btn("production", "Live", n("production"))}${btn("stage", "Stage", n("stage"))}${btn("test", "Sandbox", n("test"))}</div>`;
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
    <div class="card pfd"><div class="pf-head"><h2 title="${TOTALS_NOTE}">Organisations <span class="muted">(${ui.orgs.length})</span> <span class="pv-i" aria-hidden="true">i</span><span class="sr-only">${TOTALS_NOTE}</span></h2><span class="actions"><button type="button" data-plat="world"${ui.worldBusy ? " disabled" : ""} title="Three sandboxes filled with invented data: a funding organisation, its super partner (the middle organisation) and that organisation's own partner, with gifts at every stage">${ui.worldBusy ? "Making the test world…" : "Make a test world"}</button><button class="primary" type="button" data-plat="new">Make an organisation</button></span></div>
      ${ui.world.length ? `<ol class="pf-world" aria-live="polite">${ui.world.map((w) => `<li>${esc(w)}</li>`).join("")}</ol>` : ""}
      ${ui.loaded ? platformTilesHtml(ui.orgs) : ""}
      ${ui.loaded && ui.orgs.length ? kindFilter(ui) : ""}
      ${!ui.loaded ? '<div class="empty">Loading the organisations.</div>' : ui.orgs.length === 0 ? '<div class="empty">No organisation yet.</div>' : `<div class="tablewrap"><table class="pf-table"><thead><tr><th>Organisation</th>${FIGURE_HEADS}<th>Last CRM pick-up</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${shownOrgs(ui).map((o) => row(o, o.id === ui.detail?.id)).join("") || '<tr><td colspan="11" class="muted">No organisation of this kind.</td></tr>'}</tbody></table></div>`}</div>
    ${ui.detail && open ? detail(open, ui.detail) : ""}`; // Rule: the form to make an organisation opens above the list, beside the button that asked for it, never below the table out of sight
}

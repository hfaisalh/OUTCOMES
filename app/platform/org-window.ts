/**
 * org-window.ts
 *
 * What it does: the window of one organisation on the platform console (DECISIONS 511), in four tabs: Details (its figures, name, kind, and making a Stage live), People (who has an account), Features (its switches) and Delete.
 * Who calls it: app/platform/org-window-session.ts, which draws it outside the page. Depends on: the feature registry, the kinds and relations (modules/20-platform), the shared window tabs and the switch. Pure: the organisation and the screen state in, HTML out.
 * Data flow: its buttons are marked data-plat and handled in app/platform/platform-events.ts, which asks the server and draws again from its answer.
 *
 * Rules:
 * - Rule (DECISIONS 511): the list keeps only what is compared across organisations. Everything else about one organisation is here.
 * - Rule (privacy): counts and dates only. The People tab shows who can sign in to the organisation, never a donor or a beneficiary.
 */

import { FEATURES } from "../../modules/20-platform/features";
import { kindLabel, ORG_KINDS, type OrgKind } from "../../modules/20-platform/org-kinds";
import { ORG_RELATIONS, relationLabel, relationOf } from "../../modules/20-platform/org-relations";
import type { PlatformOrg } from "../shared/api";
import { shortDateTime } from "../shared/dates";
import { esc } from "../shared/pages";
import { switchHtml } from "../shared/switch";
import { windowTabs, winPanel, type WinTab } from "../shared/window-tabs";
import { figuresHtml } from "./platform-dashboard";

// --- Types ---
export type OrgTab = "details" | "people" | "features" | "delete";
export interface Detail { id: string; people: { email: string; name: string; role: string }[]; loaded: boolean; tab?: OrgTab; delError?: string /* why a delete was refused, shown beside its button */; goLive?: boolean /* the Make this stage live question is open (DECISIONS 469) */ }

// --- Small pieces, shared with the list ---
const when = (iso: string): string => (iso === "" ? '<span class="muted">Never</span>' : esc(shortDateTime(iso)));
export const kindPill = (k: OrgKind): string => `<span class="pill ${k === "test" ? "review" : k === "stage" ? "stage" : "ready"}">${kindLabel(k)}</span>`;
// Internal is said with a pill; External is the ordinary case and is said only in the window, so the list stays quiet (DECISIONS 501).
export const relationPill = (o: PlatformOrg): string => (relationOf(o.relation) === "internal" ? `<span class="pill" title="One of our own offices or sister organisations">${relationLabel("internal")}</span>` : "");
export const relationChoices = (now: string): string => ORG_RELATIONS.map((r) => `<option value="${r.id}"${r.id === now ? " selected" : ""}>${r.label}: ${r.what}</option>`).join("");
// Only the moves the rule allows are offered: a sandbox stays a sandbox, a Stage goes live by its own button, and Live may go back to Stage (DECISIONS 469).
const kindChoices = (k: OrgKind): string => ORG_KINDS.filter((x) => x.id === k || (k === "production" && x.id === "stage")).map((x) => `<option value="${x.id}"${x.id === k ? " selected" : ""}>${x.label}: ${x.what}</option>`).join("");

// --- Making a Stage live: it asks in the window first, and only the Yes button does it ---
function goLive(o: PlatformOrg, asking: boolean): string {
  return `<section class="pf-golive"><h3>Make this stage live</h3>
    <p class="muted">The organisation goes live as it is: its setup, people, partners, gifts and records all stay. Nothing is copied and nothing is rebuilt. From then on donor messages can be sent and delivery can be reported back to the CRM. Remove any trial gifts you do not want first.</p>
    ${asking ? `<div class="note warnnote" role="alertdialog" aria-label="Please confirm"><span>Make <b>${esc(o.name)}</b> live now, with everything in it?</span> <span class="actions"><button type="button" class="primary" data-plat="go-live-yes" data-org="${esc(o.id)}">Yes, make it live</button> <button type="button" data-plat="go-live-no">Cancel</button></span></div>` : `<button type="button" data-plat="go-live" data-org="${esc(o.id)}">Make this stage live</button>`}</section>`;
}

// --- Delete ---
// Rule (DECISIONS 440): only a sandbox can be deleted here, with the word DELETE typed. A test world goes in one step: the sandboxes that are its super partners can go with it.
function removal(o: PlatformOrg, refused?: string): string {
  if (o.kind !== "test") return `<section><h3>Delete</h3><p class="muted">A ${kindLabel(o.kind)} organisation holds real data, so it cannot be deleted here.</p></section>`;
  const linked = o.linked ?? [];
  return `<section class="pf-danger"><h3>Delete this sandbox</h3>
    <p class="muted">Removes <b>${esc(o.name)}</b> with everything in it: its gifts, records, people and history. It cannot be undone.</p>
    ${linked.length ? `<label class="pf-check"><input type="checkbox" id="plat-del-linked" checked> Also delete the sandbox${linked.length === 1 ? "" : "es"} that ${linked.length === 1 ? "is its super partner" : "are its super partners"}: ${linked.map((x) => esc(x.name)).join(", ")}</label>` : ""}
    <div class="pf-del"><label class="wf-field"><span>Type <b>DELETE</b> to confirm</span><input id="plat-del" autocomplete="off"></label><button type="button" class="danger" data-plat="delete" data-org="${esc(o.id)}">Delete the sandbox</button></div>${refused ? `<div class="note warnnote" role="alert">${esc(refused)}</div>` : ""}</section>`;
}

// --- The four tabs ---
function detailsTab(o: PlatformOrg, d: Detail): string {
  return `<section><h3>Figures</h3>${figuresHtml(o)}</section>
    <section><h3>Name and kind</h3><div class="pf-grid">
      <label class="wf-field"><span>Name</span><input id="plat-dname" value="${esc(o.name)}" autocomplete="off"></label>
      ${o.kind === "production" ? `<label class="wf-field"><span>Kind</span><select id="plat-dkind">${kindChoices(o.kind)}</select></label>` : `<input type="hidden" id="plat-dkind" value="${o.kind}"><div class="wf-field"><span>Kind</span><div>${kindPill(o.kind)}</div></div>`}
      <label class="wf-field"><span>Internal or external</span><select id="plat-drel">${relationChoices(relationOf(o.relation))}</select></label></div>
      <p class="muted">${o.kind === "test" ? "A sandbox holds invented data, so it never becomes a Stage or a Live organisation. Sample data can only be loaded here." : o.kind === "stage" ? "A Stage holds real data and the real setup. Nothing leaves it: no message to a donor, nothing reported back to the CRM." : "Live: real data, in use. It can be moved back to Stage."}</p>
      <p class="muted" title="Only needed when another organisation asks this one to be its super partner: they type this code in the Super partner popup.">Organisation code: <b>${esc(o.id)}</b></p>
      <div class="actions"><button class="primary" type="button" data-plat="save" data-org="${esc(o.id)}">Save</button></div></section>
    ${o.kind === "stage" ? goLive(o, d.goLive === true) : ""}`;
}
function peopleTab(d: Detail): string {
  if (!d.loaded) return '<div class="muted">Loading.</div>';
  if (d.people.length === 0) return '<div class="empty">No one has an account here yet.</div>';
  return `<div class="tablewrap"><table class="gridlines"><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>${d.people.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.email)}</td><td>${esc(p.role)}</td></tr>`).join("")}</tbody></table></div>`;
}
const featuresTab = (o: PlatformOrg): string => `<div class="pf-feats">${FEATURES.map((f) => `<div>${switchHtml({ label: f.label, on: o.features[f.id] === true, attrs: `data-plat-feature="${esc(o.id)}|${esc(f.id)}"`, hint: f.what })}</div>`).join("")}</div>
  <p class="muted">A feature switched off is hidden from this organisation and changes none of its data.</p>`;

// --- The window ---
export function orgWindowHtml(o: PlatformOrg, d: Detail, message = "", error = ""): string {
  const tabs: WinTab[] = [{ id: "details", label: "Details" }, d.loaded ? { id: "people", label: "People", count: d.people.length } : { id: "people", label: "People" }, { id: "features", label: "Features" }, { id: "delete", label: "Delete" }];
  const tab = tabs.some((t) => t.id === d.tab) ? (d.tab as string) : "details";
  const panel = (id: OrgTab, inner: string): string => `<div class="pf-body" ${winPanel("org", id, tab)}>${inner}</div>`;
  const said = `${message ? `<div class="note" role="status">${esc(message)}</div>` : ""}${error ? `<div class="note warnnote" role="alert">${esc(error)}</div>` : ""}`;
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="pf-dh" data-plat="close-overlay"><div class="pf-box ow-box">
    <header role="none" class="gw-head"><div><h2 id="pf-dh">${esc(o.name)}</h2><div class="gw-sub">${kindPill(o.kind)} ${relationPill(o)} <span class="muted">Last CRM pick-up ${when(o.lastPickup)}</span></div></div>
      <span class="actions"><button type="button" class="primary" data-action="switch-org" data-org="${esc(o.id)}">Open the organisation</button><button type="button" data-plat="close" aria-label="Close">Close</button></span></header>
    ${windowTabs("org", o.id, tabs, tab, "About this organisation")}
    ${said ? `<div class="ow-said">${said}</div>` : ""}
    ${panel("details", detailsTab(o, d))}${panel("people", peopleTab(d))}${panel("features", featuresTab(o))}${panel("delete", removal(o, d.delError))}
  </div></div>`;
}

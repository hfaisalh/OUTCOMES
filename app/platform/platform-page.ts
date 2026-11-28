/**
 * platform-page.ts
 *
 * What it does: the platform console (DECISIONS 336), opened from the Platform settings button, for platform administrators only. It is not inside any organisation, so it shows no gift, beneficiary or donor: only the organisations, with their counts and settings. It lists them, switches a feature for one, makes a new organisation with its first administrator, and opens an organisation.
 * Who calls it: app/main.ts, when the session is in the platform place. Depends on: the feature registry (modules/20-platform/features.ts), the organisation menu and esc. Pure: it takes the organisations and the screen state and returns HTML.
 * Data flow: the buttons are handled in app/platform/platform-events.ts, which asks the server and draws again from its answer.
 * UX: one table of the organisations, a test organisation marked in words as well as colour, a feature switch for each, and a short form to make an organisation.
 */

import { FEATURES } from "../../modules/20-platform/features";
import type { PlatformOrg } from "../shared/api";
import { switchHtml } from "../shared/switch";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export interface PlatformUi { orgs: PlatformOrg[]; message: string; error: string; creating: boolean; loaded: boolean }
export const noPlatformUi = (): PlatformUi => ({ orgs: [], message: "", error: "", creating: false, loaded: false });

const row = (o: PlatformOrg): string => `<tr><th scope="row"><b>${esc(o.name)}</b><div class="muted">${esc(o.id)}</div></th>
  <td>${o.kind === "test" ? '<span class="pill review">Test</span>' : '<span class="pill ready">Production</span>'}</td>
  <td class="num">${o.gifts}</td><td class="num">${o.users}</td><td class="num">${o.partners}</td>
  <td><div class="pf-feats">${FEATURES.map((f) => switchHtml({ label: `${f.label} in ${o.name}`, on: o.features[f.id] === true, attrs: `data-pf-feature="${esc(o.id)}|${esc(f.id)}"`, compact: true })).join("")}</div></td>
  <td><button type="button" data-action="switch-org" data-org="${esc(o.id)}">Open</button></td></tr>`;

const form = (): string => `<form class="card pf-form" data-pf="create-form" aria-labelledby="pf-ch"><h2 id="pf-ch">Make an organisation</h2>
  <p class="muted">It starts empty, with its first administrator. Give the administrator a temporary password (12 or more characters) and tell them to keep it private.</p>
  <div class="pf-grid">
    <label class="wf-field"><span>Short code</span><input id="pf-id" autocomplete="off" placeholder="for example alpha" required></label>
    <label class="wf-field"><span>Name</span><input id="pf-name" autocomplete="off" placeholder="Alpha Welfare Trust" required></label>
    <label class="wf-field"><span>Kind</span><select id="pf-kind"><option value="production">Production: real data</option><option value="test">Test: invented data only</option></select></label>
    <label class="wf-field"><span>First administrator's name</span><input id="pf-aname" autocomplete="off" required></label>
    <label class="wf-field"><span>Their email</span><input id="pf-aemail" type="email" autocomplete="off" required></label>
    <label class="wf-field"><span>Temporary password</span><input id="pf-apass" type="password" autocomplete="new-password" required></label>
  </div>
  <div class="actions"><button class="primary" type="button" data-pf="create">Make the organisation</button><button type="button" data-pf="cancel">Cancel</button></div></form>`;

export function platformPage(ui: PlatformUi): string {
  return `<h1>Platform settings</h1>
    <p class="sub">The organisations on OUTCOMES. This is outside any organisation, so it shows no gifts, beneficiaries or donors, only counts and settings. Open an organisation to work in it.</p>
    ${ui.message ? `<div class="note" role="status">${esc(ui.message)}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    <div class="card"><div class="pf-head"><h2>Organisations <span class="muted">(${ui.orgs.length})</span></h2><button class="primary" type="button" data-pf="new">Make an organisation</button></div>
      ${!ui.loaded ? '<div class="empty">Loading the organisations.</div>' : ui.orgs.length === 0 ? '<div class="empty">No organisation yet.</div>' : `<div class="tablewrap"><table class="pf-table"><thead><tr><th>Organisation</th><th>Kind</th><th class="num">Gifts</th><th class="num">People</th><th class="num">Partners</th><th>Features on</th><th><span class="sr-only">Open</span></th></tr></thead><tbody>${ui.orgs.map(row).join("")}</tbody></table></div>`}
      <p class="muted">A feature switched off is hidden from that organisation and changes none of its data. The switches here are the same ones on an organisation's own Organisation page. A test organisation is for invented data only.</p></div>
    ${ui.creating ? form() : ""}`;
}

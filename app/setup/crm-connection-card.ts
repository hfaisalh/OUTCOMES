/**
 * crm-connection-card.ts
 *
 * What it does: the card where an organisation's direct CRM connection is set and tried (DECISIONS 467, 468): the address, the two keys,
 * a Test button and what the test found.
 * Who calls it: app/draw/page-body.ts, under the CRM connection page. Depends on: the shared page helpers. Pure: it returns HTML text.
 * Data flow: the saved connection and the screen's state -> a form and a list of checks.
 *
 * UX: a key box is a password box and is always drawn empty. A saved key is never shown, not even in part: the box says "Saved" and
 * typing replaces it. Only an OUTCOMES platform administrator may change the connection; anyone who may change settings can try it.
 */

import type { ConnectionCheck } from "../../modules/01c-crm-connector/reader";
import { esc } from "../shared/pages";
import { introHtml } from "../shared/intro";

// --- State the card is drawn from ---

export interface CrmConnectionUi {
  baseUrl: string;
  hasRead: boolean; // a read key is saved
  hasReport: boolean; // a report-back key is saved
  saved: boolean; // a connection is saved for this organisation
  canSet: boolean; // the person is a platform administrator
  busy: string;
  note: string;
  error: string;
  test: { ok: boolean; checks: ConnectionCheck[] } | null;
}

// --- The card ---

const hintId = (id: string): string => `${id}-hint`;
const address = (ui: CrmConnectionUi, off: boolean): string =>
  `<label class="fld"><span>CRM address</span><input type="url" id="crm-base" value="${esc(ui.baseUrl)}" placeholder="https://crm.example.org/api/outcomes/v1" autocomplete="off" spellcheck="false" aria-describedby="${hintId("crm-base")}"${off ? " disabled" : ""}><small class="muted" id="${hintId("crm-base")}">The address the CRM developer gave. Empty it and save to go back to uploaded files.</small></label>`;
// A key box: always empty, so a saved key can never be read from the page.
const keyBox = (id: string, label: string, has: boolean, hint: string, off: boolean): string =>
  `<label class="fld"><span>${esc(label)} ${has ? '<span class="pill ok">Saved</span>' : ""}</span><input type="password" id="${id}" value="" placeholder="${has ? "Saved. Type a new key to replace it" : "Paste the key here"}" autocomplete="new-password" spellcheck="false" aria-describedby="${hintId(id)}"${off ? " disabled" : ""}><small class="muted" id="${hintId(id)}">${esc(hint)}</small></label>`;

function results(t: NonNullable<CrmConnectionUi["test"]>): string {
  const rows = t.checks.map((c) => `<li class="${c.ok ? "ok" : "bad"}"><b>${c.ok ? "Passed" : "Failed"}:</b> ${esc(c.name)}. <span class="muted">${esc(c.detail)}</span></li>`).join("");
  return `<div class="note ${t.ok ? "" : "warnnote"}" role="status"><b>${t.ok ? "The connection works." : "The connection is not ready."}</b> Nothing was saved and no gift was read into OUTCOMES.<ul class="crm-checks">${rows}</ul></div>`;
}

export function crmConnectionCard(ui: CrmConnectionUi): string {
  const off = !ui.canSet || ui.busy !== "";
  return `<div class="card crm-conn"><h2>Read the CRM directly</h2>
    ${introHtml("With a connection, OUTCOMES reads new and changed gifts from the CRM by itself, so no files are uploaded. The keys are locked before they are saved and are never shown again, here or anywhere.", "muted")}
    ${ui.canSet ? "" : `<p class="muted">Only an OUTCOMES platform administrator can change the connection. You can try it.</p>`}
    <div class="crm-form">
      ${address(ui, off)}
      ${keyBox("crm-token", "Read key", ui.hasRead, "Lets OUTCOMES read gifts. It cannot change anything in the CRM.", off)}
      ${keyBox("crm-report", "Report-back key (optional)", ui.hasReport, "Lets OUTCOMES tell the CRM a gift was delivered. Leave empty to send nothing back yet.", off)}
    </div>
    ${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    ${ui.note ? `<div class="note" role="status">${esc(ui.note)}</div>` : ""}
    ${ui.busy ? `<div class="progress" role="status"><span class="spinner"></span><span>${esc(ui.busy)}</span></div>` : ""}
    <div class="actions">
      ${ui.canSet ? `<button type="button" class="primary" data-crm="save"${ui.busy ? " disabled" : ""}>Save the connection</button>` : ""}
      <button type="button" data-crm="test"${ui.busy || !ui.saved ? " disabled" : ""}>Test the connection</button>
      ${ui.saved ? `<button type="button" data-crm="reread"${ui.busy ? " disabled" : ""} title="Use this after the CRM adds a column or another website. A pick-up normally reads only what changed since the last one.">Read everything again</button>` : ""}
      ${ui.saved ? `<button type="button" data-crm="catalogue"${ui.busy ? " disabled" : ""} title="Reads the CRM's list of items, so they can be set up before their first gift. No gift is read.">Read the catalogue</button>` : ""}
      ${ui.canSet && ui.hasReport ? `<button type="button" data-crm="drop-report"${ui.busy ? " disabled" : ""} title="Use this when the saved report-back key belongs to another CRM address, for example a sandbox.">Remove the report-back key</button>` : ""}
      ${ui.saved ? "" : `<span class="muted">Save the address and the read key first, then test.</span>`}
    </div>
    ${ui.test ? results(ui.test) : ""}
  </div>`;
}

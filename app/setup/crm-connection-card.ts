/**
 * crm-connection-card.ts
 *
 * What it does: the card where an organisation's direct CRM connection is set and tried (DECISIONS 467): the address, the names of the two server
 * settings that hold the keys, a Test button and what the test found.
 * Who calls it: app/draw/page-body.ts, under the CRM connection page. Depends on: the shared page helpers. Pure: it returns HTML text.
 * Data flow: the saved connection and the screen's state -> a form and a list of checks.
 *
 * UX: a key is never typed here. The card asks for the NAME of the setting that holds it on the server, and says so.
 * Only an OUTCOMES platform administrator may change the connection; anyone who may change settings can try it.
 */

import type { ConnectionCheck } from "../../modules/01c-crm-connector/reader";
import { esc } from "../shared/pages";
import { introHtml } from "../shared/intro";

// --- State the card is drawn from ---

export interface CrmConnectionUi {
  baseUrl: string;
  tokenEnv: string;
  reportTokenEnv: string;
  saved: boolean; // a connection is saved for this organisation
  canSet: boolean; // the person is a platform administrator
  busy: string;
  note: string;
  error: string;
  test: { ok: boolean; checks: ConnectionCheck[] } | null;
}

// --- The card ---

const field = (id: string, label: string, value: string, placeholder: string, hint: string, off: boolean): string =>
  `<label class="fld"><span>${esc(label)}</span><input type="text" id="${id}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" spellcheck="false"${off ? " disabled" : ""}><small class="muted">${esc(hint)}</small></label>`;

function results(t: NonNullable<CrmConnectionUi["test"]>): string {
  const rows = t.checks.map((c) => `<li class="${c.ok ? "ok" : "bad"}"><b>${c.ok ? "Passed" : "Failed"}:</b> ${esc(c.name)}. <span class="muted">${esc(c.detail)}</span></li>`).join("");
  return `<div class="note ${t.ok ? "" : "warnnote"}" role="status"><b>${t.ok ? "The connection works." : "The connection is not ready."}</b> Nothing was saved and no gift was read into OUTCOMES.<ul class="crm-checks">${rows}</ul></div>`;
}

export function crmConnectionCard(ui: CrmConnectionUi): string {
  const off = !ui.canSet || ui.busy !== "";
  return `<div class="card crm-conn"><h2>Read the CRM directly</h2>
    ${introHtml("With a connection, OUTCOMES reads new and changed gifts from the CRM by itself, so no files are uploaded. A key is never typed here: the keys are kept in the server's settings, and this card holds only the name of each setting.", "muted")}
    ${ui.canSet ? "" : `<p class="muted">Only an OUTCOMES platform administrator can change the connection. You can try it.</p>`}
    <div class="crm-form">
      ${field("crm-base", "CRM address", ui.baseUrl, "https://crm.example.org/api/outcomes/v1", "The address the CRM developer gave. Leave it empty and save to go back to uploaded files.", off)}
      ${field("crm-token", "Name of the read key's setting", ui.tokenEnv, "CRM_READ_MYORG", "Starts with CRM_. The key itself goes into the server's settings under this name.", off)}
      ${field("crm-report", "Name of the report-back key's setting (optional)", ui.reportTokenEnv, "CRM_REPORT_MYORG", "Leave empty to send nothing back to the CRM yet.", off)}
    </div>
    ${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    ${ui.note ? `<div class="note" role="status">${esc(ui.note)}</div>` : ""}
    ${ui.busy ? `<div class="progress" role="status"><span class="spinner"></span><span>${esc(ui.busy)}</span></div>` : ""}
    <div class="actions">
      ${ui.canSet ? `<button type="button" class="primary" data-crm="save"${ui.busy ? " disabled" : ""}>Save the connection</button>` : ""}
      <button type="button" data-crm="test"${ui.busy || !ui.saved ? " disabled" : ""}>Test the connection</button>
      ${ui.saved ? "" : `<span class="muted">Save an address first, then test it.</span>`}
    </div>
    ${ui.test ? results(ui.test) : ""}
  </div>`;
}

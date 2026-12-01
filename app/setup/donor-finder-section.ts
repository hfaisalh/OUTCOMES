/**
 * donor-finder-section.ts
 *
 * What it does: the "Find the same donors" part of the Salesforce card: choose the CRM files, see how many were found and send them to Needs attention (DECISIONS 403).
 * Who calls it: salesforce-card.ts. Depends on: the match rules and the page helpers. Pure: values in, HTML out.
 * Data flow: the finder's state in, HTML out. The choosing and the button are handled in app/events/donor-events.ts.
 */

import { isClear, type DonorMatch } from "../../modules/28-salesforce-import/donor-match";
import { esc, metric } from "../shared/pages";

export interface FinderUi { names: string[]; problems: string[]; found: DonorMatch[] | null; busy: string; compared?: boolean }

export function donorFinderSection(ui: FinderUi): string {
  const found = ui.found;
  const clear = found?.filter(isClear).length ?? 0;
  const result = !found ? "" : found.length === 0 ? `<div class="note" role="status">No new matches found.</div>`
    : `<div class="metrics">${metric(found.length, "Possible same donors")}${metric(clear, "Clear matches", "ok")}${metric(found.length - clear, "To check", found.length > clear ? "warn" : "")}</div>
      ${ui.compared ? "" : `<div class="note warnnote" role="status">Email, phone and postcode were not compared. Also choose the CRM <b>Donors</b> export and the Salesforce reports that hold contact details.</div>`}
      <div class="actions"><button type="button" class="primary" data-donor-send>Send ${found.length} to Needs attention</button></div>
      <p class="muted">Clear matches are joined at once (you can change this on the Rules page, and undo any of them). The rest wait for your answer.</p>`;
  return `<section class="sf-find"><h3>Find the same donors</h3>
    <p class="muted">Choose together: the CRM exports <b>Donation lines</b>, <b>Legacy donations</b> (with donor name, email and postcode) and <b>Donors</b>, and the Salesforce reports <b>Implementable Transactions</b> and <b>Gift Batch Upload</b>. Order numbers, names, emails, phones and postcodes are compared in this browser. Contact details are never saved; only whether they agree.</p>
    <label class="fld"><span>Files to compare (CSV)</span><input type="file" id="crm-order-files" multiple accept=".csv,text/csv"${ui.busy ? " disabled" : ""}></label>
    ${ui.names.length ? `<p class="muted">Read: ${ui.names.map(esc).join(", ")}</p>` : ""}
    ${ui.problems.map((p) => `<div class="note warnnote" role="alert">${esc(p)}</div>`).join("")}
    ${ui.busy ? `<div class="progress" role="status"><span class="spinner"></span><span>${esc(ui.busy)}</span></div>` : ""}
    ${result}</section>`;
}

/**
 * donor-finder-section.ts
 *
 * What it does: the "Find the same donors" part of the Salesforce card: choose the CRM files, see how many were found and send them to Needs attention (DECISIONS 403).
 * Who calls it: salesforce-card.ts. Depends on: the match rules and the page helpers. Pure: values in, HTML out.
 * Data flow: the finder's state in, HTML out. The choosing and the button are handled in app/events/donor-events.ts.
 */

import { isStrong, type DonorMatch } from "../../modules/28-salesforce-import/donor-match";
import { esc, metric } from "../shared/pages";

export interface FinderUi { names: string[]; problems: string[]; found: DonorMatch[] | null; busy: string }

export function donorFinderSection(ui: FinderUi): string {
  const found = ui.found;
  const strong = found?.filter(isStrong).length ?? 0;
  const result = !found ? "" : found.length === 0 ? `<div class="note" role="status">No new matches found.</div>`
    : `<div class="metrics">${metric(found.length, "Possible same donors")}${metric(strong, "Order and name agree", "ok")}${metric(found.length - strong, "To check", found.length > strong ? "warn" : "")}</div>
      <div class="actions"><button type="button" class="primary" data-donor-send>Send ${found.length} to Needs attention</button></div>
      <p class="muted">Nothing is joined until you answer each one there.</p>`;
  return `<section class="sf-find"><h3>Find the same donors</h3>
    <p class="muted">Choose the CRM exports <b>Donation lines</b> and <b>Legacy donations</b>. Every order in them is compared with these Salesforce files. They are read in this browser; no contact details are read.</p>
    <label class="fld"><span>CRM files (CSV)</span><input type="file" id="crm-order-files" multiple accept=".csv,text/csv"${ui.busy ? " disabled" : ""}></label>
    ${ui.names.length ? `<p class="muted">Read: ${ui.names.map(esc).join(", ")}</p>` : ""}
    ${ui.problems.map((p) => `<div class="note warnnote" role="alert">${esc(p)}</div>`).join("")}
    ${ui.busy ? `<div class="progress" role="status"><span class="spinner"></span><span>${esc(ui.busy)}</span></div>` : ""}
    ${result}</section>`;
}

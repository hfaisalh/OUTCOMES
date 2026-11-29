/**
 * communications-toolbar.ts
 *
 * What it does: the buttons above the list of messages (DECISIONS 352): build what is due, download as a file (Fields only or Ready to send, CSV or JSON), mark the chosen ones sent or failed, and bring a results file back. Send by email is there once the organisation's mail server is set up (DECISIONS 357).
 * Who calls it: communications-page.ts. Depends on: the screen state in communications-ui.ts. Pure: the state and the counts in, HTML out.
 * Data flow: the counts of queued and chosen messages in; one block of HTML out. The buttons carry data-obx and are handled by communications-events.ts.
 *
 * Rules:
 * - Rule: Download takes the chosen messages, or everything queued when none is chosen, and its label says which and how many.
 * - Rule: a button that has nothing to act on is disabled, never hidden, so the toolbar does not move.
 */

import type { ObxUi } from "./communications-ui";

export function toolbarHtml(ui: ObxUi, queued: number, ready = false): string {
  const chosen = ui.picked.length;
  const count = chosen > 0 ? chosen : queued;
  return `<div class="card obx-bar">
    <div class="obx-group" role="group" aria-label="Make the messages that are due">
      <button type="button" class="primary" data-obx="build">Build today's instructions</button>
    </div>
    <div class="obx-group" role="group" aria-label="Download a file for your mailing tool">
      <label>What the file holds <select data-obx-opt="mode"><option value="fields"${ui.mode === "fields" ? " selected" : ""}>Fields only (your tool owns the design)</option><option value="ready"${ui.mode === "ready" ? " selected" : ""}>Ready to send (finished email)</option></select></label>
      <label>Format <select data-obx-opt="format"><option value="csv"${ui.format === "csv" ? " selected" : ""}>CSV</option><option value="json"${ui.format === "json" ? " selected" : ""}>JSON</option></select></label>
      <button type="button" data-obx="download"${count === 0 ? " disabled" : ""}>${chosen > 0 ? `Download chosen (${chosen})` : `Download all queued (${queued})`}</button>
    </div>
    <div class="obx-group" role="group" aria-label="Send the messages by email from OUTCOMES">
      ${ui.confirm === "send" ? `<span class="obx-sure" role="group" aria-label="Confirm sending"><button type="button" class="primary" data-obx="send">Send ${count} by email now</button><button type="button" data-obx="unsure">Cancel</button></span>` : `<button type="button" data-obx="ask" data-key="send"${count === 0 || !ready ? " disabled" : ""}>${chosen > 0 ? `Send chosen (${chosen}) by email` : `Send all queued (${queued}) by email`}</button>`}
    </div>
    <div class="obx-group" role="group" aria-label="Say what happened to the chosen messages">
      <button type="button" data-obx="mark-chosen" data-status="sent"${chosen === 0 ? " disabled" : ""}>Mark chosen as sent</button>
      <button type="button" data-obx="mark-chosen" data-status="failed"${chosen === 0 ? " disabled" : ""}>Mark chosen as failed</button>
      <input type="file" id="obx-file" class="sr-only" accept=".csv,text/csv" aria-label="Results file (CSV with instruction_id and status)" tabindex="-1">
      <button type="button" data-obx="upload">Upload results</button>
    </div>
    <p class="muted obx-help">${ready ? "Send by email uses your mail server (set below) and the sender rules. It sends 15 at a time, only to donors whose email you keep, and only from a Confirmed sender. A message that cannot be sent stays queued with the reason." : "Sending from OUTCOMES is off: set up your mail server below. In a CRM, the CRM can send these instead."} Or download the file, load it into your mailing tool, send, then upload the results (a CSV with instruction_id and status, sent or failed) to bring the answers back.</p>
  </div>`;
}

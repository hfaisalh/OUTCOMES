/**
 * communications-page.ts
 *
 * What it does: draws the Communications page (DECISIONS 352): the messages OUTCOMES asks a mailing system to send to donors, with how many are created, exported, sent or failed, the toolbar, the list, the open message with its preview, and the addresses the report links are made from. OUTCOMES sends nothing itself yet, and the page says so.
 * Who calls it: app/draw/page-body.ts. Depends on: communications-toolbar.ts, communications-detail.ts, communications-ui.ts, and View and esc from app/shared/pages.ts. Pure: it takes a View and returns HTML.
 * Data flow: the outbox, the templates and the screen state in; HTML out. Clicks are handled by communications-events.ts.
 *
 * Rules:
 * - Rule: a refusal or a note is said in words under the title. What a download could not finish, what could not be made and why, and the IDs a results file did not match are listed, so nothing goes quiet.
 * - Rule: a status is said in words as well as colour.
 */

import { windowTabs, winPanel, winTabOf } from "../shared/window-tabs";
import { introHtml } from "../shared/intro";
import { reportFieldsOf } from "../../modules/22-templates/report-fields";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { kindLabel, STATUSES, type Instruction, type Status } from "../../modules/23-outbox/types";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";
import { needsApproval } from "../../modules/23-outbox/approval";
import { detailHtml, statusPill } from "./communications-detail";
import { toolbarHtml } from "./communications-toolbar";
import { emailCard } from "./communications-email";
import { sendersCard } from "./communications-senders";
import type { ObxUi } from "./communications-ui";

const notes = (ui: ObxUi): string => [
  ui.error ? `<div class="note obx-err" role="alert"><b>Not done:</b> ${esc(ui.error)}</div>` : "",
  ui.note ? `<div class="note" role="status">${esc(ui.note)}</div>` : "",
  ui.skipped.length > 0 ? `<div class="note"><b>Could not make ${ui.skipped.length}:</b> <ul>${ui.skipped.slice(0, 8).map((s) => `<li>${esc(kindLabel(s.kind as Instruction["kind"]))} for ${esc(s.giftKey)}: ${esc(s.why)}</li>`).join("")}</ul></div>` : "",
  ui.unknown.length > 0 ? `<div class="note"><b>${ui.unknown.length} ID${ui.unknown.length === 1 ? "" : "s"} in the file ${ui.unknown.length === 1 ? "is" : "are"} not in the outbox</b> and ${ui.unknown.length === 1 ? "was" : "were"} left out: ${esc(ui.unknown.slice(0, 5).join(", "))}${ui.unknown.length > 5 ? ", and more" : ""}.</div>` : "",
  ui.problems.length > 0 ? `<div class="note"><b>The file is made, with this to look at:</b> <ul>${ui.problems.slice(0, 6).map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : "",
].join("");

function settingsCard(s: { baseUrl: string; givingUrl: string; organisation: string; protection?: string; keepDonorEmail?: boolean }, codesByEmail: boolean): string {
  const level = s.protection === "password" ? "password" : "code";
  const noCodes = level === "code" && !codesByEmail ? `<p class="note obx-err" role="status">Sending codes by email is not ready: set up the mail server under Email sending below and confirm a sender. Until then, choose "Password in the message" below, or the report page cannot be opened.</p>` : "";
  return `<div class="card obx-set"><h2>Where the links point</h2>
    <p class="muted">The report link in each message is made from the report page address. Both addresses must start with https://.</p>
    <div class="obx-fields">
      <label>Report page address<input data-obx-set="baseUrl" type="url" value="${esc(s.baseUrl)}" placeholder="https://reports.example.org" autocomplete="off"></label>
      <label>Giving page address<input data-obx-set="givingUrl" type="url" value="${esc(s.givingUrl)}" placeholder="https://giving.example.org/give" autocomplete="off"></label>
      <label>Name to sign messages with<input data-obx-set="organisation" type="text" value="${esc(s.organisation)}" placeholder="The name of the organisation" autocomplete="off"></label>
      <label>How a donor opens the report<select data-obx-set="protection"><option value="code"${level === "code" ? " selected" : ""}>A code emailed to the donor (needs the donor email kept)</option><option value="password"${level === "password" ? " selected" : ""}>A password in the message</option></select></label>
      <label class="obx-check"><input data-obx-set="keep" type="checkbox"${s.keepDonorEmail === true ? " checked" : ""}> Keep the donor's email address in AMAL Platform (off by default)</label>
    </div>${noCodes}
    <p class="muted">The link never expires. The password is in the download once and then only a hash is kept, so a lost file means a new link. Keeping the email lets AMAL Platform email a code and fill the email column of a download; switching it off forgets every kept address.</p>
    <button type="button" data-obx="save-settings">Save</button></div>`;
}

// Rule (DECISIONS 426): the day's work (the messages) and the setup that is done once (senders, email sending, report links) are tabs, so the page is one subject at a time. Every tab is drawn and only hidden, so typed settings survive a change of tab.
function commsTabs(v: View, parts: { id: string; label: string; count?: number; html: string }[]): string {
  const current = winTabOf(v.winTabs?.["obx"], "communications", parts);
  return `<div class="obx-tabs">${windowTabs("obx", "communications", parts.map(({ id, label, count }) => ({ id, label, ...(count !== undefined ? { count } : {}) })), current, "Parts of Communications", "pf-tabs win-tabs dash-tabstrip")}${parts.map((p) => `<div ${winPanel("obx", p.id, current)}>${p.html}</div>`).join("")}</div>`;
}

export function communicationsPage(v: View, ui: ObxUi): string {
  const box = v.outbox ?? { records: [], settings: { baseUrl: "", givingUrl: "", organisation: "" } } as NonNullable<View["outbox"]>;
  const all = [...box.records].sort((a, b) => b.sendDate.localeCompare(a.sendDate) || a.id.localeCompare(b.id));
  const count = (s: Status): number => box.records.filter((i) => i.status === s).length;
  const shown = all.filter((i) => ui.filter === "all" || (ui.filter === "approval" ? needsApproval(i) : i.status === ui.filter));
  // Rule (DECISIONS 514): the messages that wait for a person's approval have their own tile, first, so the day's approving starts there.
  const waiting = box.records.filter(needsApproval).length;
  const approvalTile = `<button type="button" class="metric tile${waiting > 0 ? " warn" : ""}" data-obx="tile" data-s="approval" aria-pressed="${ui.filter === "approval" ? "true" : "false"}"><b>${waiting}</b><span>To approve</span></button>`;
  const allPicked = shown.length > 0 && shown.every((i) => ui.picked.includes(i.id));
  const tile = (s: Status, label: string): string => `<button type="button" class="metric tile${s === "failed" && count(s) > 0 ? " warn" : ""}" data-obx="tile" data-s="${s}" aria-pressed="${ui.filter === s ? "true" : "false"}"><b>${count(s)}</b><span>${label}</span></button>`;
  const open = all.find((i) => i.id === ui.open);
  const extras = reportFieldsOf(v.outcomeTypes ?? [], (v.kindFeatures ?? {}) as SavedFeatures);
  const line = (i: Instruction): string => `<tr class="rowlink${i.id === ui.open ? " sel" : ""}" data-obx="open" data-id="${esc(i.id)}" tabindex="0" aria-label="Open ${esc(kindLabel(i.kind))} for ${esc(i.donorName)}"><td><input type="checkbox" data-obx-pick="${esc(i.id)}"${ui.picked.includes(i.id) ? " checked" : ""} aria-label="Choose ${esc(kindLabel(i.kind))} for ${esc(i.donorName)}"></td><td class="num">${esc(shortDate(i.sendDate))}</td><td>${esc(kindLabel(i.kind))}</td><td class="clip">${esc(i.donorName)}</td><td class="clip">${esc(i.benefit)}</td><td class="clip">${esc(i.templateName)}</td><td>${statusPill(i)}</td></tr>`;
  const list = shown.length > 0
    ? `<div class="tablewrap"><table><thead><tr><th><input type="checkbox" data-obx-pickall="1"${allPicked ? " checked" : ""} title="Tick every message shown" aria-label="Tick every message shown (${shown.length})"></th><th class="num">Due</th><th>Kind</th><th>Donor</th><th>Benefit</th><th>Template</th><th>Status</th></tr></thead><tbody>${shown.map(line).join("")}</tbody></table></div>`
    : `<div class="empty">${box.records.length === 0 ? "No messages yet. Press Build today's instructions to make the ones that are due. If the Templates page has no templates, load the full set there first." : ui.filter === "approval" ? "Nothing waits for approval." : `No ${ui.filter} messages.`}</div>`;
  return `<h1>Communications</h1>
    ${introHtml(`The messages to send to donors: a progress report, a payment reminder, a notice when a place is released, an invitation to renew, a request for feedback. AMAL Platform makes the instructions and keeps track. Another system sends them.`)}
    ${notes(ui)}
    ${commsTabs(v, [
      { id: "messages", label: "Messages", count: box.records.length, html: `<div class="metrics">${approvalTile}${STATUSES.map((s) => tile(s.id, s.label)).join("")}</div>
    ${toolbarHtml(ui, box.records, box.host?.ready === true)}
    <div class="card"><h2>Messages <span class="muted">(${shown.length}${ui.filter === "all" ? "" : ui.filter === "approval" ? " to approve" : ` ${ui.filter}`})</span>${ui.filter === "all" ? "" : ` <button type="button" data-obx="tile" data-s="all">Show all</button>`}</h2>${list}</div>
    ${open ? detailHtml(open, v.templates?.records ?? [], extras, ui) : ""}` },
      { id: "senders", label: "Senders", html: sendersCard(box, ui.senders) },
      { id: "email", label: "Email sending", html: emailCard(box.host, ui.emailDraft) },
      { id: "links", label: "Report links", html: settingsCard(box.settings, box.host?.codesByEmail === true) },
    ])}`;
}

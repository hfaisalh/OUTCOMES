/**
 * communications-detail.ts
 *
 * What it does: the panel under the list for the message that is open (DECISIONS 352): who it is for, when it is due, which template and version, the subject, what a person or a results file said about it, the email as the donor would see it (in the same sandboxed frame as the Templates page), and the buttons for that one message.
 * Who calls it: communications-page.ts. Depends on: the template rules (merge, check) in modules/22-templates and the preview frame height (app/templates/templates-frame.ts). Pure: the message in, HTML out.
 * Data flow: the open message, the library and the width in; one block of HTML out.
 *
 * Rules:
 * - Rule: the frame has sandbox with nothing allowed, so nothing in an email can run a script, submit a form or open a window, whatever was pasted. What is shown is the cleaned template merged with the values kept when the message was built.
 * - Rule: a message whose template was removed says so in words. It is never shown empty without a reason.
 * - Rule: Remove is offered only for a queued message. One that was downloaded, sent or failed stays as a record.
 * - Rule (DECISIONS 355): the page of the message shows how often it was opened and the latest tries, in words. Switching a link off, making a new one and switching off every link of the donor each need a second press. A screen never holds the password, the hash or the code, and shows the donor's address only masked.
 */

import type { ReportField } from "../../modules/22-templates/fields";
import { escapeHtml, renderTemplate } from "../../modules/22-templates/render";
import type { Template } from "../../modules/22-templates/templates";
import { knownOf } from "../../modules/22-templates/validate";
import { isApproved } from "../../modules/23-outbox/approval";
import { kindLabel, type Instruction } from "../../modules/23-outbox/types";
import { shortDate, shortDateTime } from "../shared/dates";
import { frameHeight } from "../templates/templates-frame";
import type { ObxUi } from "./communications-ui";

export const STATUS_PILL: Record<string, string> = { queued: "blue", exported: "unrouted", sent: "ready", failed: "review" };
export const STATUS_WORD: Record<string, string> = { queued: "Created", exported: "Exported", sent: "Sent", failed: "Failed" };
// Rule (DECISIONS 514): a message that still waits says whether a person has approved it, in words. Once it has left, its status says what happened to it.
export const statusPill = (i: Instruction): string => (i.status !== "queued" ? `<span class="pill ${STATUS_PILL[i.status]}">${STATUS_WORD[i.status]}</span>` : isApproved(i) ? `<span class="pill ready" title="Approved by ${escapeHtml(i.approved?.by ?? "")}. It can be sent or downloaded.">Approved</span>` : `<span class="pill unrouted" title="A person approves it before it is sent or downloaded">To approve</span>`);

function frame(i: Instruction, library: Template[], extras: ReportField[], width: ObxUi["width"]): string {
  const t = library.find((x) => x.id === i.templateId);
  if (!t) return `<div class="empty">Its template, ${escapeHtml(i.templateName)}, is not in your templates any more, so there is no email to show. Load the full set on the Templates page.</div>`;
  const body = renderTemplate(t.html, knownOf(extras), { values: i.mergeValues, flags: i.flags }).text;
  const doc = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#f2f4f8">${body}`;
  return `<div class="tp-frame-wrap" tabindex="0" role="region" aria-label="Email as the donor would see it"><iframe class="tp-frame ${width}" style="height:${frameHeight(body, width)}px" title="The email for ${escapeHtml(i.donorName)}" sandbox="" srcdoc="${escapeHtml(doc)}"></iframe></div>`;
}

const TRY_WORD: Record<string, string> = { opened: "Opened", wrong: "Wrong password or code", locked: "Locked", revoked: "Link switched off", reissued: "New link made", "code-sent": "Code emailed" };

// A button that needs a second press: the first asks, the second does it.
const twice = (ui: ObxUi, key: string, what: string, label: string, sure: string, data: string, off = false): string => ui.confirm === key
  ? `<span class="obx-sure" role="group" aria-label="${escapeHtml(sure)}"><button type="button" class="primary" data-obx="${what}" ${data}>${escapeHtml(sure)}</button><button type="button" data-obx="unsure">Cancel</button></span>`
  : `<button type="button" data-obx="ask" data-key="${escapeHtml(key)}"${off ? " disabled" : ""}>${escapeHtml(label)}</button>`;

function pageRows(i: Instruction & { emailMask?: string; hasPassword?: boolean }): string {
  const a = i.access, n = a?.opened ?? 0;
  const state = a && a.revokedAt !== "" ? `Switched off ${shortDateTime(a.revokedAt)}` : n === 0 ? "Not opened yet" : `Opened ${n} time${n === 1 ? "" : "s"}, last ${shortDateTime(a?.lastOpenedAt ?? "")}`;
  const tries = (a?.log ?? []).slice(-10).reverse().map((e) => `<li>${shortDateTime(e.at)}: ${TRY_WORD[e.outcome] ?? e.outcome}</li>`).join("");
  return `<div><dt>Report page</dt><dd>${escapeHtml(state)}${i.hasPassword ? " (has a password)" : ""}</dd></div><div><dt>Donor email</dt><dd>${i.emailMask ? escapeHtml(i.emailMask) : '<span class="muted">not kept</span>'}</dd></div>${tries ? `<div class="obx-wide"><dt>Latest tries</dt><dd><ul class="obx-tries">${tries}</ul></dd></div>` : ""}`;
}

export function detailHtml(i: Instruction, library: Template[], extras: ReportField[], ui: ObxUi): string {
  const pressed = (on: boolean): string => ` aria-pressed="${on ? "true" : "false"}"${on ? ' class="on"' : ""}`;
  const row = (k: string, v: string): string => `<div><dt>${k}</dt><dd>${v === "" ? '<span class="muted">none</span>' : escapeHtml(v)}</dd></div>`;
  return `<div class="card obx-detail" id="obx-detail" aria-live="polite">
    <div class="pf-head"><h2>${escapeHtml(kindLabel(i.kind))} for ${escapeHtml(i.donorName)}</h2>${statusPill(i)}</div>
    <dl class="obx-facts">${pageRows(i)}${i.approved ? row("Approved", `${i.approved.by}, ${shortDateTime(i.approved.at)}`) : i.status === "queued" ? row("Approved", "Not yet") : ""}${row("Due", shortDate(i.sendDate))}${row("Donor ID", i.donorId)}${row("Gift", `${i.giftKey} (${i.benefit})`)}${row("Template", `${i.templateName}, version ${i.templateVersion}`)}${row("Subject", i.subject)}${row("Last change", shortDateTime(i.statusAt))}${row("Said about it", i.statusNote)}</dl>
    <div class="tp-bar" role="group" aria-label="Preview and this message">
      <span class="tp-seg" role="group" aria-label="Width"><button type="button" data-obx="width" data-w="desktop"${pressed(ui.width === "desktop")}>Desktop</button><button type="button" data-obx="width" data-w="mobile"${pressed(ui.width === "mobile")}>Mobile</button></span>
      ${i.status !== "queued" ? "" : isApproved(i) ? `<button type="button" data-obx="approve-one" data-off="1" data-id="${escapeHtml(i.id)}">Withdraw approval</button>` : `<button type="button" class="primary" data-obx="approve-one" data-id="${escapeHtml(i.id)}">Approve</button>`}
      <button type="button" data-obx="mark-one" data-status="sent" data-id="${escapeHtml(i.id)}"${i.status === "sent" ? " disabled" : ""}>Mark as sent</button>
      <button type="button" data-obx="mark-one" data-status="failed" data-id="${escapeHtml(i.id)}"${i.status === "sent" || i.status === "failed" ? " disabled" : ""}>Mark as failed</button>
      ${i.status === "queued" ? `<button type="button" data-obx="remove-one" data-id="${escapeHtml(i.id)}">Remove</button>` : ""}
      ${twice(ui, `revoke:${i.id}`, "revoke-one", "Switch off this link", "Yes, switch it off", `data-id="${escapeHtml(i.id)}"`, i.access?.revokedAt !== undefined && i.access.revokedAt !== "")}
      ${twice(ui, `reissue:${i.id}`, "reissue-one", "Make a new link", "Yes, make a new link", `data-id="${escapeHtml(i.id)}"`)}
      ${twice(ui, `donor:${i.donorId}`, "revoke-donor", "Switch off every link of this donor", "Yes, switch off all", `data-donor="${escapeHtml(i.donorId)}"`)}
      <button type="button" data-obx="close">Close</button>
    </div>
    ${frame(i, library, extras, ui.width)}
  </div>`;
}

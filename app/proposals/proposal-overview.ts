/**
 * proposal-overview.ts
 *
 * What it does: the Overview tab of a proposal (DECISIONS 414): its name and dates, the funder's approval (send the version, then record the funder's answer, with the notice that lists the changes), and every version.
 * Who calls it: proposal-window.ts. Depends on: modules/29-proposals (approval, status) and the date helper. Pure: data in, HTML out.
 *
 * UX: the one thing to do next is the main button; the notice is shown as text to copy; recording the answer is a manager's, so others see why the buttons are missing.
 */

import { noticeText } from "../../modules/29-proposals/approval";
import { latest } from "../../modules/29-proposals/proposals";
import { nextStep } from "../../modules/29-proposals/status";
import type { Proposal } from "../../modules/29-proposals/types";
import { shortDate } from "../shared/dates";
import { esc } from "../shared/pages";
import { REQ } from "../shared/required-mark";

const VERSION_WORDS = { draft: "Draft", sent: "With the funder", approved: "Approved", declined: "Declined" } as const;

export function overviewTab(p: Proposal, funderName: string, canApprove: boolean): string {
  const v = latest(p);
  const name = v.n === 1 ? "The proposal" : `Amendment ${v.n - 1}`;
  const funderStep = p.closeOut ? "" : v.status === "sent"
    ? `<section class="prp-step"><h3>${name} is with the funder</h3><p>The funder can approve it on their own screen. If they answer another way, record it here.</p>
        ${canApprove ? `<form class="prp-form" data-prp-form="decide" data-id="${esc(p.id)}"><label>Note <span class="muted">(needed when declined: what to put right)</span><input name="note" autocomplete="off"></label>
          <div class="actions"><button type="submit" class="primary" name="approve" value="1">Funder approved</button><button type="submit" name="approve" value="0">Funder declined</button></div></form>` : `<p class="muted">Only a manager can record the funder's answer.</p>`}
        <details><summary>The notice sent</summary><pre class="prp-notice">${esc(noticeText(p, funderName))}</pre></details></section>`
    : v.status === "approved" ? "" : v.changes.length === 0 ? "" : `<section class="prp-step"><h3>${name} is ready to send to the funder</h3>
        <pre class="prp-notice" id="prp-notice">${esc(noticeText(p, funderName))}</pre>
        <div class="actions"><button type="button" class="primary" data-prp="send" data-id="${esc(p.id)}">Send to the funder</button><button type="button" data-prp="copy-notice">Copy the notice</button></div>
        <p class="muted">The funder's people see it on their own screen and approve or decline it there. For a funder without an account, send the notice your usual way and record their answer here. Nothing can change while it is with them.</p></section>`;
  const versions = p.versions.map((x) => `<tr><td>${x.n === 1 ? "Proposal" : `Amendment ${x.n - 1}`}</td><td><span class="pill ${x.status === "approved" ? "ready" : x.status === "declined" ? "review" : x.status === "sent" ? "blue" : "unrouted"}">${VERSION_WORDS[x.status]}</span></td><td>${x.changes.length ? `<ul class="prp-changes">${x.changes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : '<span class="muted">No change yet</span>'}</td><td>${x.decidedAt ? shortDate(x.decidedAt) : x.sentAt ? `Sent ${shortDate(x.sentAt)}` : ""}${x.note ? `<div class="muted">${esc(x.note)}</div>` : ""}</td></tr>`).join("");
  return `<p class="prp-next"><b>Next:</b> ${esc(nextStep(p)) || "Nothing: the proposal is closed."}</p>
    ${funderStep}
    <form class="prp-form" data-prp-form="edit" data-id="${esc(p.id)}"><h3>Details</h3>
      <div class="prp-row"><label>Name ${REQ}<input name="name" value="${esc(p.name)}" required autocomplete="off"></label><label>Starts<input name="start" type="date" value="${esc(p.start)}"></label><label>Ends<input name="end" type="date" value="${esc(p.end)}"></label></div>
      <p class="muted">Funder: ${esc(funderName)}. Currency: ${esc(p.currency)}.</p><button type="submit">Save details</button></form>
    <section><h3>Versions</h3><div class="twrap"><table><thead><tr><th>Version</th><th>Where</th><th>What it changes</th><th>When</th></tr></thead><tbody>${versions}</tbody></table></div>
      <p class="muted">After the funder approves, any change opens an amendment. Lines are only ever added or closed, so work already made is never made again.</p></section>`;
}

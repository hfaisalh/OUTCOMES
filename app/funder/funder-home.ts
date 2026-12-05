/**
 * funder-home.ts
 *
 * What it does: a funder's own screen (DECISIONS 417): what waits for its approval (with the list of changes, Approve and Decline), each of its proposals (where it stands, agreed, received and still to come, the next payment and its milestone, each item's progress, the versions), its beneficiaries and outcomes, and, for its administrator, its people.
 * Who calls it: app/draw/draw.ts, when the person signed in is a funder. Depends on: the funder slice, the cards in this folder, the money helper and esc. Pure: data in, HTML out.
 *
 * UX: the one thing to do (approve) comes first; money and progress are words and figures, never colour alone; it reflows to one column on a phone, like the partner's screen.
 */

import type { FunderScreen } from "../shared/api";
import { money } from "../gifts/gift-money";
import { shortDate } from "../shared/dates";
import { esc } from "../portal/partner-outcomes";
import { giftsCardHtml } from "./funder-gifts";
import { peopleCardHtml } from "./funder-people";
import { funderUi } from "./funder-ui";

// --- Waiting for approval ---
function waitingHtml(s: FunderScreen): string {
  if (s.waiting.length === 0) return "";
  const items = s.waiting.map((w) => `<li class="fw-item"><h3>${esc(w.version)}: ${esc(w.name)} <span class="muted">${esc(w.proposalId)}</span></h3><pre class="prp-notice">${esc(w.notice)}</pre>
    ${!s.canApprove ? '<p class="muted">Waiting for your organisation\'s approver.</p>'
      : funderUi.declining === w.proposalId ? `<div class="prp-form"><label>What should change?<textarea id="fnd-note" rows="2"></textarea></label><div class="actions"><button type="button" data-action="fnd-decline" data-id="${esc(w.proposalId)}">Decline and send back</button><button type="button" data-action="fnd-decline-cancel">Cancel</button></div></div>`
      : `<div class="actions"><button type="button" class="primary" data-action="fnd-approve" data-id="${esc(w.proposalId)}">Approve</button><button type="button" data-action="fnd-decline-open" data-id="${esc(w.proposalId)}">Decline</button></div>`}</li>`).join("");
  return `<section class="card fw-card" aria-labelledby="fw-h"><h2 id="fw-h">Waiting for your approval</h2><ul class="phome-list">${items}</ul></section>`;
}

// --- One proposal ---
function proposalHtml(s: FunderScreen, p: FunderScreen["proposals"][number]): string {
  const bar = (part: number, whole: number) => `<span class="meter" aria-hidden="true"><i style="width:${whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0}%"></i></span>`;
  const lines = p.lines.map((l) => {
    const whole = l.kind === "living" ? (l.months ?? 0) : l.qty;
    return `<tr><td><b>${esc(l.item)}</b><div class="muted">${l.kind === "living" ? `${l.qty} supported for ${l.months} months` : `${l.qty} to deliver`}${l.closed ? ", closed" : ""}${l.pending ? ", waiting for your approval" : ""}</div></td><td class="num">${l.released} of ${whole} ${l.kind === "living" ? "months" : ""} ${bar(l.released, whole)}</td><td class="num">${l.underway}</td><td class="num">${l.complete}</td></tr>`;
  }).join("");
  const next = p.next ? `<p><b>Next payment:</b> ${esc(p.next.label)}, ${money(p.next.amount, p.currency)}${p.next.milestone ? `, ${p.next.met ? "its milestone is met" : `once ${esc(p.next.milestone)}`}` : ""}.</p>` : "";
  const versions = p.versions.length ? `<details><summary>Versions</summary><ul class="prp-changes">${p.versions.map((v) => `<li><b>${esc(v.name)}</b>: ${esc(v.status)}${v.when ? ` ${shortDate(v.when)}` : ""}<ul>${v.changes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></li>`).join("")}</ul></details>` : "";
  return `<section class="card" aria-labelledby="fp-${esc(p.id)}"><h2 id="fp-${esc(p.id)}">${esc(p.name)} <span class="muted">${esc(p.id)}</span></h2>
    <p><span class="pill blue">${esc(p.status)}</span>${p.start || p.end ? ` <span class="muted">${p.start ? shortDate(p.start) : "?"} to ${p.end ? shortDate(p.end) : "?"}</span>` : ""}</p>
    <div class="prp-figs"><div><b>${money(p.agreed, p.currency)}</b><span>agreed</span></div><div><b>${money(p.received, p.currency)}</b><span>received</span></div><div><b>${money(p.due, p.currency)}</b><span>still to come</span></div></div>
    ${next}${p.closed ? `<p>${esc(p.closed.words)}</p>` : ""}
    ${lines ? `<div class="tablewrap"><table><thead><tr><th>Item</th><th class="num">Started</th><th class="num">Under way</th><th class="num">Complete</th></tr></thead><tbody>${lines}</tbody></table></div>` : ""}${versions}</section>`;
}

export function funderHomeHtml(s: FunderScreen, who: string, version: string, canReturn = false): string {
  const empty = s.proposals.length === 0 ? `<section class="card"><div class="empty">Nothing has been sent to you yet. When ${esc(s.orgName || "we")} send${s.orgName ? "s" : ""} you a proposal, it appears here for your approval.</div></section>` : "";
  return `<div class="phome">
    <header class="phome-bar"><div class="phome-brand"><img class="brand-mark" src="/brand/mark-light.svg" alt="" width="30" height="30"><span>AMAL Platform<small>${esc(s.funder.name)}</small></span></div>
      <div class="phome-who"><span class="badge-demo">${canReturn ? "Testing as funder" : "Funder"}</span><span class="ver">${esc(version)}</span><span>${esc(who)}</span>${canReturn ? `<button data-action="view-as" data-partner="">Back to staff</button>` : ""}<button data-action="sign-out">Sign out</button></div></header>
    <main class="phome-main">
      <h1>Welcome, ${esc(s.funder.name)}</h1><p class="sub">Your proposals${s.orgName ? ` with ${esc(s.orgName)}` : ""}, their progress, and what your support is doing. You see only your own.</p>
      ${funderUi.message ? `<div class="note" role="status">${esc(funderUi.message)}</div>` : ""}${funderUi.error ? `<p class="prp-error" role="alert">${esc(funderUi.error)}</p>` : ""}
      ${waitingHtml(s)}${empty}
      <div class="phome-grid"><div class="phome-col">${s.proposals.map((p) => proposalHtml(s, p)).join("")}${giftsCardHtml(s)}</div>
        <aside class="phome-side">${peopleCardHtml(s)}<section class="card"><h2>Money</h2><p class="muted">Amounts are for reference, in ${esc(s.funder.currency)}. They follow the payments we have recorded.</p></section></aside></div>
    </main></div>`;
}

/**
 * proposal-close.ts
 *
 * What it does: the "Close and log" tab of a proposal (DECISIONS 414): closing it (each partner's actual cost and admin charge from its completion report, and what happens to money left over), and the proposal's log of every change, newest first.
 * Who calls it: proposal-window.ts. Depends on: modules/29-proposals types, the money and date helpers. Pure: data in, HTML out.
 *
 * UX: closing is a manager's and cannot be undone, so it is behind its own button with the consequence said; leftover money goes to general funds unless chosen otherwise.
 */

import type { Proposal } from "../../modules/29-proposals/types";
import { money } from "../gifts/gift-money";
import { shortDateTime } from "../shared/dates";
import { esc } from "../shared/pages";

const WHERE = { general: "to general funds", refund: "refunded to the funder", moved: "moved to another proposal", none: "nothing left over" } as const;

export function closeTab(p: Proposal, others: { id: string; name: string }[], partnerName: (id: string) => string, canApprove: boolean): string {
  const partners = [...new Set(p.lines.map((l) => l.partnerId).filter((x): x is string => !!x))];
  const done = p.closeOut;
  const close = done
    ? `<section class="prp-step"><h3>Closed</h3><p>${done.underspend === "none" ? "Nothing left over." : `${money(done.amount, p.currency)} ${WHERE[done.underspend]}${done.movedTo ? ` (${esc(done.movedTo)})` : ""}.`}</p>
        ${done.actuals.length ? `<div class="twrap"><table><thead><tr><th>Partner</th><th class="num">Actual cost</th><th class="num">Admin charge</th><th>Note</th></tr></thead><tbody>${done.actuals.map((a) => `<tr><td>${esc(partnerName(a.partnerId))}</td><td class="num">${money(a.cost, p.currency)}</td><td class="num">${money(a.admin, p.currency)}</td><td>${esc(a.note)}</td></tr>`).join("")}</tbody></table></div>` : ""}${done.note ? `<p>${esc(done.note)}</p>` : ""}</section>`
    : !canApprove ? `<p class="muted">Only a manager can close a proposal.</p>`
    : `<details class="prp-inline"><summary>Close this proposal</summary><form class="prp-form" data-prp-form="close" data-id="${esc(p.id)}">
        <p>Closing records the completion reports and what happens to money left over. It cannot be undone, and the proposal then takes no more payments or changes.</p>
        ${partners.length ? `<fieldset><legend>From each partner's completion report</legend>${partners.map((id) => `<div class="prp-row" data-actual="${esc(id)}"><b>${esc(partnerName(id))}</b><label>Actual cost<input name="cost:${esc(id)}" type="number" inputmode="decimal" min="0" step="0.01"></label><label>Admin charge<input name="admin:${esc(id)}" type="number" inputmode="decimal" min="0" step="0.01"></label><label>Note<input name="note:${esc(id)}" autocomplete="off"></label></div>`).join("")}</fieldset>` : ""}
        <div class="prp-row"><label>Money left over<select name="underspend"><option value="general">Goes to general funds</option><option value="refund">Refunded to the funder</option><option value="moved">Moved to another proposal</option><option value="none">Nothing left over</option></select></label>
          <label>Amount (${esc(p.currency)})<input name="amount" type="number" inputmode="decimal" min="0" step="0.01"></label>
          <label>Moved to<select name="movedTo"><option value="">Only when moved</option>${others.map((o) => `<option value="${esc(o.id)}">${esc(o.name)} (${esc(o.id)})</option>`).join("")}</select></label></div>
        <label>Note<input name="note" autocomplete="off"></label>
        <button type="submit" class="danger">Close the proposal</button></form></details>`;
  const log = [...p.log].reverse().map((e) => `<li><span class="muted">${shortDateTime(e.at)}, ${esc(e.by)}</span><div>${esc(e.text)}</div></li>`).join("");
  return `${close}<section><h3>Log</h3><ul class="loglist">${log}</ul></section>`;
}

/**
 * proposal-payments.ts
 *
 * What it does: the Payments tab of a proposal (DECISIONS 414): what is agreed, received and still due; the payment terms (what each payment releases, and any milestone before it can be asked for); recording a payment, which releases its term at once; and a manager releasing a term by hand.
 * Who calls it: proposal-window.ts. Depends on: modules/29-proposals (terms, values) and the money and date helpers. Pure: data in, HTML out.
 *
 * UX: each term says in words what it releases and where it stands; the date is a calendar; money is for reference, and said so.
 */

import { agreedValue, isApproved, receivedValue } from "../../modules/29-proposals/proposals";
import { nextForPayment, plannedOf } from "../../modules/29-proposals/terms";
import { suggestBreakdown } from "../../modules/29-proposals/arrivals";
import type { Proposal, Tranche } from "../../modules/29-proposals/types";
import { money } from "../gifts/gift-money";
import { shortDate } from "../shared/dates";
import { esc } from "../shared/pages";
import { REQ } from "../shared/required-mark";

const TRIGGER = { payment: "When paid", approval: "On approval", manual: "Released by a manager" } as const;

function termState(p: Proposal, t: Tranche): string {
  if (t.releasedAt) return `<span class="pill ready">Released ${shortDate(t.releasedAt)}</span>`;
  if (!isApproved(p, t)) return '<span class="pill unrouted">Waiting for the funder\'s approval</span>';
  if (p.payments.some((x) => x.trancheId === t.id)) return '<span class="pill blue">Paid, releasing</span>';
  if (t.milestone && !t.milestoneMet) return '<span class="pill unrouted">Milestone not met yet</span>';
  return t.trigger === "payment" ? '<span class="pill blue">Waiting for payment</span>' : '<span class="pill blue">Ready to release</span>';
}

export function paymentsTab(p: Proposal, canApprove: boolean, today: string): string {
  const agreed = agreedValue(p), received = receivedValue(p);
  const lineName = (id: string) => p.lines.find((l) => l.id === id);
  const summary = `<div class="prp-figs"><div><b>${money(agreed, p.currency)}</b><span>agreed</span></div><div><b>${money(received, p.currency)}</b><span>received</span></div><div><b>${money(Math.max(0, agreed - received), p.currency)}</b><span>still to come</span></div></div>`;
  const terms = p.tranches.map((t) => {
    const what = t.releases.map((r) => { const l = lineName(r.lineId); return l ? (l.kind === "living" ? `${r.qty} months of ${l.itemName}` : `${r.qty} × ${l.itemName}`) : r.lineId; }).join(", ");
    const acts = p.closeOut || t.releasedAt ? "" : [
      t.milestone && !t.milestoneMet && isApproved(p, t) ? `<button type="button" data-prp="milestone" data-id="${esc(p.id)}" data-tranche="${esc(t.id)}">Milestone met</button>` : "",
      canApprove && isApproved(p, t) ? `<button type="button" data-prp="release" data-id="${esc(p.id)}" data-tranche="${esc(t.id)}">Release now</button>` : "",
      !isApproved(p, t) ? `<button type="button" data-prp="tranche-remove" data-id="${esc(p.id)}" data-tranche="${esc(t.id)}">Take out</button>` : "",
    ].join("");
    return `<tr><td><b>${esc(t.label)}</b><div class="muted">${TRIGGER[t.trigger]}</div></td><td class="num">${t.amount ? money(t.amount, p.currency) : ""}</td><td>${esc(what)}</td><td>${t.milestone ? `${esc(t.milestone)}${t.milestoneMet ? ` <span class="muted">(met ${shortDate(t.milestoneMet.at)})</span>` : ""}` : '<span class="muted">None</span>'}</td><td>${termState(p, t)}</td><td class="prp-acts">${acts}</td></tr>`;
  }).join("");
  const open = p.lines.filter((l) => !l.closed);
  // Rule (DECISIONS 505): a payment that came before its payment term waits. The breakdown of what it could cover is suggested, and filled into the form below.
  const waiting = p.closeOut ? undefined : p.payments.find((x) => !x.trancheId);
  const sug = waiting ? suggestBreakdown(p, waiting.amount) : undefined;
  const sugQty = (lineId: string): number => sug?.lines.find((x) => x.lineId === lineId)?.qty ?? 0;
  const waitNote = waiting && sug ? `<div class="note arv-wait" role="status"><b>${money(waiting.amount, p.currency)} received on ${shortDate(waiting.date)} is waiting for a payment term.</b> ${sug.used > 0 ? `At this proposal's prices it could cover ${esc(sug.lines.filter((x) => x.qty > 0).map((x) => `${x.qty} ${x.kind === "living" ? "months of" : "×"} ${x.itemName}`).join(", "))}${sug.over > 0 ? `, with ${money(sug.over, p.currency)} left over` : ""}. These are filled in below: change them, add the term and send the amendment to the funder. When it is approved, this payment pays it.` : "It does not cover a whole unit of any open line. Add a payment term below saying what it releases."}</div>` : "";
  const addTerm = p.closeOut || open.length === 0 ? "" : `<details class="prp-inline"${waiting ? " open" : ""}><summary>Add a payment term</summary><form class="prp-form" data-prp-form="tranche-add" data-id="${esc(p.id)}">
    <div class="prp-row"><label>Name<input name="label" placeholder="Payment ${p.tranches.length + 1}" autocomplete="off"></label>
      <label>Released<select name="trigger"><option value="payment">When the payment arrives</option><option value="approval">As soon as the funder approves</option><option value="manual">By a manager</option></select></label>
      <label>Expected amount (${esc(p.currency)})<input name="amount" type="number" inputmode="decimal" min="0" step="0.01"${waiting ? ` value="${esc(String(waiting.amount))}"` : ""}></label></div>
    <label>Milestone before it can be asked for <span class="muted">(optional)</span><input name="milestone" autocomplete="off" placeholder="For example 20 pumps installed"></label>
    <fieldset><legend>What it releases</legend><div class="prp-row">${open.map((l) => { const cap = l.kind === "living" ? (l.months ?? 0) : l.qty; const left = cap - plannedOf(p, l.id); return `<label>${esc(l.itemName)} <span class="muted">(${left} ${l.kind === "living" ? "months" : "units"} left)</span><input name="rel:${esc(l.id)}" type="number" inputmode="numeric" min="0" max="${left}" step="1" value="${sugQty(l.id)}"></label>`; }).join("")}</div></fieldset>
    <button type="submit">Add payment term</button></form></details>`;
  const next = nextForPayment(p);
  const pay = p.closeOut ? "" : `<form class="prp-form" data-prp-form="pay" data-id="${esc(p.id)}"><h3>Record a payment</h3>
    <div class="prp-row"><label>Date received ${REQ}<input name="date" type="date" value="${esc(today)}" required></label><label>Amount (${esc(p.currency)}) ${REQ}<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" value="${next ? esc(String(next.amount)) : ""}" required></label><label>Reference <span class="muted">(optional)</span><input name="ref" autocomplete="off"></label></div>
    <button type="submit" class="primary">Record payment</button><p class="muted">${next ? `It pays ${esc(next.label)}, which then releases its work orders into Gifts.` : "No payment term is waiting for a payment: it will be recorded and release nothing."}</p></form>`;
  const paid = p.payments.length ? `<section><h3>Payments received</h3><div class="twrap"><table><thead><tr><th>Date</th><th class="num">Amount</th><th>Pays</th><th>Reference</th></tr></thead><tbody>${p.payments.map((x) => `<tr><td>${shortDate(x.date)}</td><td class="num">${money(x.amount, x.currency)}</td><td>${esc(p.tranches.find((t) => t.id === x.trancheId)?.label ?? "Waiting for a payment term")}</td><td>${esc(x.ref)}</td></tr>`).join("")}</tbody></table></div></section>` : "";
  return `${summary}${waitNote}<section><h3>Payment terms</h3>${p.tranches.length ? `<div class="twrap"><table><thead><tr><th>Term</th><th class="num">Expected</th><th>Releases</th><th>Milestone</th><th>Where</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${terms}</tbody></table></div>` : '<p class="muted">No payment terms yet. Each term says what one payment releases, so part payments never have to buy half an item.</p>'}${addTerm}</section>
    ${pay}${paid}<p class="muted">Money is for reference only: AMAL Platform records it, never moves it.</p>`;
}

/**
 * arrival-window.ts
 *
 * What it does: the window of one funder payment that is waiting (DECISIONS 513): who paid, when, the order and the amount; the proposal OUTCOMES suggests and why; where the proposal has no payment term waiting, how the money would break down on its lines; and the one button that counts it.
 * Who calls it: app/proposals/arrival-window-session.ts, which draws it outside the page. Depends on: the rules in modules/29-proposals/arrivals.ts, the money and date helpers. Pure: a View and the payment's id in, HTML out ("" when the payment no longer waits).
 * Data flow: the form is the same one the card used (data-prp-form="arrival"), sent by app/proposals/proposals-events.ts. Once counted the payment no longer waits, so the window closes by itself.
 */

import { arrivalsOf, matchArrival, suggestBreakdown } from "../../modules/29-proposals/arrivals";
import { nextForPayment } from "../../modules/29-proposals/terms";
import { money } from "../gifts/gift-money";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";
import { REQ } from "../shared/required-mark";

export function arrivalWindowHtml(v: View, id: string): string {
  const ps = v.proposals;
  const a = ps ? arrivalsOf(ps).find((x) => x.id === id) : undefined;
  if (!ps || !a) return "";
  const funder = ps.funders.find((f) => f.id === a.funderId)?.name ?? a.funderId;
  const m = matchArrival(ps, a);
  const f = (label: string, value: string): string => `<div class="f"><span>${label}</span><b>${value}</b></div>`;
  const facts = `<section class="gw-card"><h3>The payment</h3><div class="fgrid">${f("Funder", esc(funder))}${f("Amount", money(a.amount, a.currency))}${f("Paid", esc(shortDate(a.date)))}${a.ref ? f("Order", esc(a.ref)) : ""}${a.payer && a.payer !== funder ? f("Paid by", esc(a.payer)) : ""}</div></section>`;
  // With no proposal there is no button, only what to do next.
  if (m.candidates.length === 0) return frame(funder, a.id, `${facts}<section class="gw-card"><h3>Where it goes</h3><p class="arv-why"><span class="pill unrouted">No proposal for this funder yet</span> It waits here and releases nothing. Make the proposal on Proposals, then count this payment on it.</p><div class="actions"><button type="button" data-page="proposals" data-arvclose="x">Go to Proposals</button></div></section>`);
  const names = new Map(ps.records.map((p) => [p.id, p.name]));
  const options = m.candidates.map((pid) => `<option value="${esc(pid)}"${pid === m.proposalId ? " selected" : ""}>${esc(pid)} ${esc(names.get(pid) ?? "")}</option>`).join("");
  // Rule (DECISIONS 505): the proposal's payment terms decide what is released. Only where no term is waiting is a breakdown suggested, on the proposal's prices, to help write one.
  const p = ps.records.find((x) => x.id === m.proposalId);
  const b = p && !nextForPayment(p) ? suggestBreakdown(p, a.amount) : null;
  const breakdown = b && b.lines.some((l) => l.qty > 0)
    ? `<section class="gw-card"><h3>What it could pay for on ${esc(m.proposalId ?? "")}</h3><div class="tablewrap"><table class="gridlines"><thead><tr><th>Line</th><th class="num">Price</th><th class="num">Quantity</th><th class="num">Cost</th></tr></thead><tbody>${b.lines.filter((l) => l.qty > 0).map((l) => `<tr><td>${esc(l.itemName)}</td><td class="num">${money(l.price, a.currency)}</td><td class="num">${l.qty}${l.kind === "living" ? " months" : ""}</td><td class="num">${money(l.cost, a.currency)}</td></tr>`).join("")}</tbody></table></div>${b.over > 0 ? `<p class="muted">${money(b.over, a.currency)} is left over: a part payment never buys part of an item.</p>` : ""}<p class="muted">A suggestion only, to help write the payment term. Nothing is released until the proposal has one.</p></section>` : "";
  return frame(funder, a.id, `${facts}<section class="gw-card"><h3>Count it on a proposal</h3><p class="arv-why">${esc(m.why)}</p>
    <form class="arv-form" data-prp-form="arrival" data-arrival="${esc(a.id)}"><label><span>Proposal ${REQ}</span><select name="proposalId" required>${m.proposalId ? "" : `<option value="">Choose a proposal</option>`}${options}</select></label><button type="submit" class="primary">Count as its payment</button></form></section>${breakdown}`);
}

// The window's frame, shared by both cases.
const frame = (funder: string, id: string, body: string): string => `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="arv-h" data-arvclose="overlay"><div class="pf-box arv-box">
  <header role="none" class="gw-head"><div><h2 id="arv-h">${esc(funder)}</h2><div class="gw-sub"><span class="muted">Funder payment waiting</span></div></div><button type="button" data-arvclose="x" aria-label="Close">Close</button></header>
  <div class="pf-body gw" data-arrival-id="${esc(id)}">${body}</div></div></div>`;

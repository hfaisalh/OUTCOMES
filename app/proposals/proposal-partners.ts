/**
 * proposal-partners.ts
 *
 * What it does: the Partners tab of a proposal (DECISIONS 414): ask partners to price lines, see their prices side by side against the funder's price, and choose who delivers each line. The lowest price is suggested.
 * Who calls it: proposal-window.ts. Depends on: modules/29-proposals (quotes) and the money helper. Pure: data in, HTML out.
 *
 * UX: partners are told it is a price request, not an order; a price above the funder's is marked with a word, not colour alone; the suggested partner is labelled.
 */

import { suggestedPartner } from "../../modules/29-proposals/quotes";
import type { Proposal } from "../../modules/29-proposals/types";
import { money } from "../gifts/gift-money";
import { esc } from "../shared/pages";
import { REQ } from "../shared/required-mark";

export function partnersTab(p: Proposal, partners: { id: string; name: string }[]): string {
  const name = (id: string) => partners.find((x) => x.id === id)?.name ?? id;
  const open = p.lines.filter((l) => !l.closed);
  if (open.length === 0) return `<div class="empty">Add lines on the Items tab first, then ask partners to price them.</div>`;
  const lines = open.map((l) => {
    const qs = p.quotes.filter((q) => q.lineId === l.id);
    const best = suggestedPartner(p, l.id);
    const rows = qs.map((q) => {
      const above = q.status === "quoted" && (q.currency ?? p.currency) === p.currency && (q.price ?? 0) > l.price;
      const price = q.status === "quoted" ? `${money(q.price ?? 0, q.currency ?? p.currency)}${above ? ' <span class="pill review">Above the funder\'s price</span>' : ""}` : q.status === "declined" ? '<span class="muted">Declined</span>' : '<span class="muted">Waiting</span>';
      const chosen = l.partnerId === q.partnerId;
      return `<tr><td>${esc(name(q.partnerId))}${q.partnerId === best ? ' <span class="pill ready">Lowest</span>' : ""}</td><td class="num">${price}${q.note ? `<div class="muted">${esc(q.note)}</div>` : ""}</td><td>${chosen ? '<span class="pill blue">Chosen</span>' : p.closeOut || q.status === "declined" ? "" : `<button type="button" data-prp="choose" data-id="${esc(p.id)}" data-line="${esc(l.id)}" data-partner="${esc(q.partnerId)}">Choose</button>`}</td></tr>`;
    }).join("");
    const chosenOther = l.partnerId && !qs.some((q) => q.partnerId === l.partnerId) ? `<p>Chosen: <b>${esc(name(l.partnerId))}</b> <span class="muted">(without a price request)</span></p>` : "";
    return `<section class="prp-line"><h3>${esc(l.itemName)} <span class="muted">${esc(l.id)}, ${l.kind === "living" ? `${l.qty} for ${l.months} months` : `${l.qty}`}, funder's price ${money(l.price, p.currency)}${l.kind === "living" ? " a month" : ""}</span></h3>
      ${qs.length ? `<div class="twrap"><table><thead><tr><th>Partner</th><th class="num">Their price</th><th><span class="sr-only">Choose</span></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">No partner asked yet.</p>'}${chosenOther}
      ${p.closeOut ? "" : `<form class="prp-form prp-row" data-prp-form="choose" data-id="${esc(p.id)}" data-line="${esc(l.id)}"><label>Or choose any partner ${REQ}<select name="partnerId" required><option value="">Choose a partner</option>${partners.map((x) => `<option value="${esc(x.id)}"${x.id === l.partnerId ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label><button type="submit">Choose</button></form>`}</section>`;
  }).join("");
  const ask = p.closeOut || partners.length === 0 ? (partners.length ? "" : `<p class="muted">No partners yet. Add them on the Partners page.</p>`) : `<form class="prp-form" data-prp-form="quote-ask" data-id="${esc(p.id)}"><h3>Ask for prices</h3>
    <fieldset><legend>Lines to price</legend>${open.map((l) => `<label class="tick"><input type="checkbox" name="lineIds" value="${esc(l.id)}" checked> ${esc(l.itemName)}</label>`).join(" ")}</fieldset>
    <fieldset><legend>Partners to ask</legend>${partners.map((x) => `<label class="tick"><input type="checkbox" name="partnerIds" value="${esc(x.id)}"> ${esc(x.name)}</label>`).join(" ")}</fieldset>
    <button type="submit">Send price requests</button><p class="muted">Partners see a price request on their screen, marked "not an order". They never see the funder or the funder's price. They confirm work only when it reaches them in a batch.</p></form>`;
  return `${ask}${lines}`;
}

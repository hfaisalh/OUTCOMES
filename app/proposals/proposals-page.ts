/**
 * proposals-page.ts
 *
 * What it does: the Proposals page (DECISIONS 414): one row per proposal with its funder, where it stands, what is agreed and received, and the next step. A click opens the proposal's window. Funders and their price lists open from a button.
 * Who calls it: app/draw/page-body.ts. Depends on: modules/29-proposals (status and totals), the money and date helpers, and the View. Pure: a View in, HTML out.
 *
 * UX: one main action (New proposal); an empty page says what to do first (a funder, then a proposal); a status is always a word, never colour alone.
 */

import { agreedValue, receivedValue } from "../../modules/29-proposals/proposals";
import { amendmentNote, nextStep, statusOf, STATUS_WORDS, type ProposalStatus } from "../../modules/29-proposals/status";
import { money } from "../gifts/gift-money";
import { introHtml } from "../shared/intro";
import { esc, type View } from "../shared/pages";

// The colour of a status pill, always beside its word.
const TONE: Record<ProposalStatus, string> = { draft: "unrouted", "with-funder": "blue", declined: "review", "choosing-partners": "unrouted", "waiting-payment": "blue", "in-delivery": "ready", closed: "done" };

export function proposalsPage(v: View): string {
  const ps = v.proposals ?? { funders: [], records: [], counter: 0, funderCounter: 0 };
  const funder = (id: string) => ps.funders.find((f) => f.id === id)?.name ?? id;
  const head = `<h1>Proposals</h1>
    ${introHtml("A proposal is what a funder (a B2B organisation or a sister entity) agrees to pay for: items from the funder's own price list, how many, and the payment terms. Partners price the lines and you choose who delivers each. When the funder pays, the work orders that payment covers go into Gifts and their workflows, like any gift.")}
    ${v.message ? `<div class="note" role="status">${esc(v.message)}</div>` : ""}
    <div class="actions"><button class="primary" data-prp="new"${ps.funders.length ? "" : " disabled title=\"Add a funder first\""}>New proposal</button><button data-prp="funders">Funders and price lists <span class="muted">(${ps.funders.length})</span></button></div>`;
  if (ps.records.length === 0) {
    return `${head}<div class="card empty">${ps.funders.length ? "No proposals yet. Click New proposal, choose the funder and give it a name." : "No funders yet. Click Funders and price lists to add the first funder and what you offer it, then make a proposal."}</div>`;
  }
  const rows = [...ps.records].reverse().map((p) => {
    const s = statusOf(p), amend = amendmentNote(p);
    const released = p.tranches.filter((t) => t.releasedAt).length;
    return `<tr class="rowlink" data-prp="open" data-id="${esc(p.id)}" tabindex="0">
      <td><b>${esc(p.name)}</b> <span class="muted">${esc(p.id)}</span></td><td>${esc(funder(p.funderId))}</td>
      <td><span class="pill ${TONE[s]}">${STATUS_WORDS[s]}</span>${amend ? ` <span class="pill unrouted">${esc(amend)}</span>` : ""}</td>
      <td class="num">${money(agreedValue(p), p.currency)}</td><td class="num">${money(receivedValue(p), p.currency)}</td>
      <td class="num">${p.tranches.length ? `${released} of ${p.tranches.length}` : '<span class="muted">None set</span>'}</td>
      <td class="muted">${esc(nextStep(p))}</td></tr>`;
  }).join("");
  return `${head}<div class="card"><div class="twrap"><table class="ptable"><thead><tr><th>Proposal</th><th>Funder</th><th>Where it stands</th><th class="num">Agreed</th><th class="num">Received</th><th class="num">Payments released</th><th>Next</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted">Money is shown for reference only. OUTCOMES records what was agreed and paid; it never moves money.</p></div>`;
}

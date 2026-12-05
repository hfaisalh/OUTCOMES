/**
 * proposals-page.ts
 *
 * What it does: the Proposals page (DECISIONS 414, tabs in DECISIONS 421). Proposals: one row per proposal with its funder, where it stands, what is agreed and received, and the next step; a click opens the proposal's window. Funders: one row per funder with its currency, price list, proposals, money and people; a click opens the funder's profile.
 * Who calls it: app/draw/page-body.ts. Depends on: modules/29-proposals (status and totals), the money and date helpers, and the View. Pure: a View in, HTML out.
 *
 * UX: one main action (New proposal); an empty page says what to do first (a funder, then a proposal); a status is always a word, never colour alone.
 */

import { arrivalsCard } from "./arrivals-card";
import { agreedValue, receivedValue } from "../../modules/29-proposals/proposals";
import { amendmentNote, nextStep, statusOf, STATUS_WORDS, type ProposalStatus } from "../../modules/29-proposals/status";
import { money } from "../gifts/gift-money";
import { introHtml } from "../shared/intro";
import { esc, type View } from "../shared/pages";
import { proposalsUi } from "./proposals-ui";
import { sourceOrdersTab, sourcesTab } from "../source-orders/source-orders-tab";

// The colour of a status pill, always beside its word.
const TONE: Record<ProposalStatus, string> = { draft: "unrouted", "with-funder": "blue", declined: "review", "choosing-partners": "unrouted", "waiting-payment": "blue", "in-delivery": "ready", closed: "done" };

export function proposalsPage(v: View): string {
  const ps = v.proposals ?? { funders: [], records: [], counter: 0, funderCounter: 0 };
  const funder = (id: string) => ps.funders.find((f) => f.id === id)?.name ?? id;
  // Rule (DECISIONS 531): the two Source tabs are shown to a signed-in organisation. A tab chosen before they went falls back to Proposals.
  const so = v.sourceOrders ?? null;
  const page = !so && (proposalsUi.page === "source-orders" || proposalsUi.page === "sources") ? "proposals" : proposalsUi.page;
  const tab = (id: string, label: string, count: number): string => `<button type="button" role="tab" aria-selected="${page === id}" class="${page === id ? "on" : ""}" data-prp="page" data-page-tab="${id}">${label} <span class="muted">(${count})</span></button>`;
  const source = page === "source-orders" || page === "sources";
  const head = `<h1>Proposals</h1>
    ${introHtml(source ? "A Source order starts work paid from the organisation's own money (a Source: income, surplus, rent, pooled donations), tied to no gift. Choose the Source and the project, add items from your own items list, and a manager approves it. Approval makes the work orders, which go into Gifts and their workflows like any gift. A standing programme has one order a month." : "A proposal is what a funder (a B2B organisation or a sister entity) agrees to pay for: items from the funder's own price list, how many, and the payment terms. Partners price the lines and you choose who delivers each. When the funder pays, the work orders that payment covers go into Gifts and their workflows, like any gift.")}
    ${v.message ? `<div class="note" role="status">${esc(v.message)}</div>` : ""}
    ${arrivalsCard(v)}
    <div class="pf-head"><nav class="tabs us-tabs" role="tablist" aria-label="Proposals, funders and Source orders">${tab("proposals", "Proposals", ps.records.length)}${tab("funders", "Funders", ps.funders.length)}${so ? tab("source-orders", "Source orders", so.orders.length) + tab("sources", "Sources", so.sources.length) : ""}</nav>
      ${page === "funders" ? `<button class="primary" data-prp="new-funder">New funder</button>` : page === "source-orders" ? `<button class="primary" data-so="new">New Source order</button>` : page === "sources" ? "" : `<button class="primary" data-prp="new"${ps.funders.length ? "" : " disabled title=\"Add a funder first\""}>New proposal</button>`}</div>`;
  if (page === "source-orders") return head + sourceOrdersTab(v);
  if (page === "sources") return head + sourcesTab(v);
  if (proposalsUi.page === "funders") return head + fundersList(v);
  if (ps.records.length === 0) {
    return `${head}<div class="card empty">${ps.funders.length ? "No proposals yet. Click New proposal, choose the funder and give it a name." : "No funders yet. Open the Funders tab to add the first funder and what you offer it, then make a proposal."}</div>`;
  }
  const rows = [...ps.records].reverse().map((p) => {
    const s = statusOf(p), amend = amendmentNote(p);
    const released = p.tranches.filter((t) => t.releasedAt).length;
    return `<tr class="rowlink" data-prp="open" data-id="${esc(p.id)}" tabindex="0">
      <td><b>${esc(p.name)}</b> <span class="muted">${esc(p.id)}</span></td><td>${esc(funder(p.funderId))}</td>
      <td><span class="pill ${TONE[s]}">${STATUS_WORDS[s]}</span>${amend ? ` <span class="pill unrouted">${esc(amend)}</span>` : ""}</td>
      <td class="num">${money(agreedValue(p), p.currency)}</td><td class="num">${money(receivedValue(p), p.currency)}</td>
      <td class="num">${p.tranches.length ? `${released} of ${p.tranches.length}` : '<span class="muted">None set</span>'}</td>
      <td class="muted clip prp-nx" title="${esc(nextStep(p))}">${esc(nextStep(p))}</td></tr>`;
  }).join("");
  return `${head}<div class="card"><div class="twrap"><table class="ptable"><thead><tr><th>Proposal</th><th>Funder</th><th>Where it stands</th><th class="num">Agreed</th><th class="num">Received</th><th class="num" title="Payments released">Released</th><th>Next</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted">Money is shown for reference only. AMAL Platform records what was agreed and paid; it never moves money.</p></div>`;
}

// --- The Funders tab (DECISIONS 421): one row a funder ---
function fundersList(v: View): string {
  const ps = v.proposals ?? { funders: [], records: [], counter: 0, funderCounter: 0 };
  if (ps.funders.length === 0) return `<div class="card empty">No funders yet. Click New funder, or add a funder's administrator on Users with a new funder.</div>`;
  const people = (id: string) => (v.logins ?? []).filter((l) => l.role === "funder" && l.funderId === id).length;
  const rows = ps.funders.map((f) => {
    const mine = ps.records.filter((p) => p.funderId === f.id);
    const agreed = mine.reduce((t, p) => t + agreedValue(p), 0), received = mine.reduce((t, p) => t + receivedValue(p), 0);
    const waiting = mine.filter((p) => statusOf(p) === "with-funder").length;
    return `<tr class="rowlink" data-prp="open-funder" data-id="${esc(f.id)}" tabindex="0"><td><b>${esc(f.name)}</b> <span class="muted">${esc(f.id)}</span></td><td>${esc(f.currency)}</td><td class="num">${f.catalogue.length}</td><td class="num">${mine.length}${waiting ? ` <span class="pill blue">${waiting} with them</span>` : ""}</td><td class="num">${money(agreed, f.currency)}</td><td class="num">${money(received, f.currency)}</td><td class="num">${people(f.id) || '<span class="muted">None</span>'}</td></tr>`;
  }).join("");
  return `<div class="card"><div class="twrap"><table class="ptable"><thead><tr><th>Funder</th><th>Currency</th><th class="num">Price list</th><th class="num">Proposals</th><th class="num">Agreed</th><th class="num">Received</th><th class="num">People</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

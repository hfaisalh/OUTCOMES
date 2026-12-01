/**
 * proposal-progress.ts
 *
 * What it does: the Progress tab of a proposal (DECISIONS 414): for each line, what is agreed, released and made into work orders, which partner they are assigned to, and how many are delivered and complete, across all partners; a button opens those gifts in Gifts; and the funder's report as text to copy.
 * Who calls it: proposal-window.ts. Depends on: modules/29-proposals (values) and the work orders and assignments it is given. Pure: data in, HTML out.
 *
 * Rule: the work orders of a proposal are found by the proposal they carry, so this never disagrees with Gifts.
 */

import type { WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import { agreedValue, receivedValue, releasedOf } from "../../modules/29-proposals/proposals";
import type { Proposal } from "../../modules/29-proposals/types";
import { money } from "../gifts/gift-money";
import { esc } from "../shared/pages";

// The key a work order is assigned and listed under: the plan for a living line, the work order for one delivered once.
export const giftKeyOf = (w: WorkOrder): string => (w.subscriptionId ? `sub:${w.subscriptionId}` : w.key);

export interface ProgressRow { lineId: string; item: string; agreed: string; released: string; orders: number; assigned: string[]; keys: string[]; delivered: number; complete: number }
// Where one gift stands in Progress, from the same reading as the Progress page (DECISIONS 232).
export type StageOf = (key: string) => { delivered: boolean; complete: boolean };

export function progressRows(p: Proposal, workOrders: WorkOrder[], assignedTo: (key: string) => string, stageOf: StageOf = () => ({ delivered: false, complete: false })): ProgressRow[] {
  return p.lines.map((l) => {
    const mine = workOrders.filter((w) => w.proposal?.id === p.id && w.proposal.line === l.id);
    const keys = [...new Set(mine.map(giftKeyOf))];
    const done = releasedOf(p, l.id);
    return { lineId: l.id, item: l.itemName, agreed: l.kind === "living" ? `${l.qty} for ${l.months} months` : String(l.closed ? l.closed.qty : l.qty), released: l.kind === "living" ? `${done} months` : String(done), orders: mine.length, assigned: [...new Set(keys.map(assignedTo).filter((x) => x !== ""))], keys, delivered: keys.filter((k) => stageOf(k).delivered).length, complete: keys.filter((k) => stageOf(k).complete).length };
  });
}

// The funder's report, in words: what was agreed, paid and released, line by line.
export function funderReport(p: Proposal, funderName: string, rows: ProgressRow[]): string {
  return [`Progress report: ${p.name} (${p.id}) for ${funderName}.`, `Agreed ${money(agreedValue(p), p.currency)}; received ${money(receivedValue(p), p.currency)}.`, "",
    ...rows.map((r) => `- ${r.item}: agreed ${r.agreed}; released ${r.released}${r.assigned.length ? `; being delivered by ${r.assigned.length} partner${r.assigned.length === 1 ? "" : "s"}` : ""}; ${r.delivered} of ${r.keys.length} gift${r.keys.length === 1 ? "" : "s"} delivered, ${r.complete} complete.`)].join("\n");
}

export function progressTab(p: Proposal, funderName: string, rows: ProgressRow[]): string {
  if (p.lines.length === 0) return `<div class="empty">Nothing to show yet. Add lines on the Items tab.</div>`;
  const all = [...new Set(rows.flatMap((r) => r.keys))];
  const body = rows.map((r) => `<tr><td><b>${esc(r.item)}</b> <span class="muted">${esc(r.lineId)}</span></td><td class="num">${esc(r.agreed)}</td><td class="num">${esc(r.released)}</td><td class="num">${r.orders}</td><td>${r.assigned.length ? esc(r.assigned.join(", ")) : '<span class="muted">Not assigned yet</span>'}</td><td class="num">${r.delivered} of ${r.keys.length}</td><td class="num">${r.complete} of ${r.keys.length}</td><td>${r.keys.length ? `<button type="button" data-prp="open-gifts" data-label="${esc(`${p.id} ${r.item}`)}" data-keys="${esc(r.keys.join(","))}">Open these gifts</button>` : ""}</td></tr>`).join("");
  return `<div class="twrap"><table><thead><tr><th>Line</th><th class="num">Agreed</th><th class="num">Released</th><th class="num">Work orders</th><th>Assigned to</th><th class="num">Delivered</th><th class="num">Complete</th><th><span class="sr-only">Open</span></th></tr></thead><tbody>${body}</tbody></table></div>
    ${all.length ? `<div class="actions"><button type="button" data-prp="open-gifts" data-label="${esc(p.id)}" data-keys="${esc(all.join(","))}">Open all of this proposal's gifts</button></div>` : ""}
    <section><h3>Report for the funder</h3><pre class="prp-notice" id="prp-report">${esc(funderReport(p, funderName, rows))}</pre><div class="actions"><button type="button" data-prp="copy-report">Copy the report</button></div>
      <p class="muted">The work itself (assigning, confirming, delivering and reporting) happens in Gifts, Allocation and Progress, the same as for any gift.</p></section>`;
}

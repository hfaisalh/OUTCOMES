/**
 * review-gift-tab.ts
 *
 * What it does: the Gift tab of the review window (DECISIONS 360): the gift as a reviewer needs to double check it, read only: who gave, what it paid for, its plan and dates, the workflow and project, who it is assigned to and what it funds, every payment, and its history.
 * Who calls it: app/allocation/progress-window.ts. Depends on: the gift rows and money helpers the Gifts page uses, the timeline card, esc and View. Pure: a View and a gift key in, HTML out.
 * Data flow: everything comes from the data the screens already hold. Nothing here changes anything: a wrong gift is put right on the Gifts page, and a gift that is not right is rejected from the decision.
 */

import { giftRows } from "../../modules/04b-commitments/gifts";
import { lineValue } from "../../modules/01c-crm-connector/work-orders";
import { giftAllocationKey } from "../gifts/gift-allocation";
import { currencyOf, money } from "../gifts/gift-money";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";
import { timelineCard } from "../timeline/timeline-card";

const row = (label: string, value: string): string => (value === "" ? "" : `<div class="f"><span>${esc(label)}</span><div>${value}</div></div>`);

export function reviewGiftHtml(v: View, key: string, partner: string, batch: number | undefined, funds: string): string {
  const g = giftRows(v.workOrders, v.workOrders, new Set(v.review.map((r) => r.key))).find((r) => giftAllocationKey(r) === key); // the key a gift is allocated and progressed under
  if (!g) return `<section class="gw-card"><h3>The gift</h3><p class="muted">This gift is not in the data any more.</p></section>`;
  const first = g.payments[0];
  const cur = currencyOf(g);
  const total = g.payments.reduce((t, w) => t + (Number.isFinite(lineValue(w)) ? lineValue(w) : 0), 0);
  const plan = g.kind === "recurring" ? `${g.paid} of ${g.planned ?? "no end"} payments made${g.planStatus ? `, plan ${esc(g.planStatus)}` : ""}` : "One payment";
  const wf = (v.frameworks ?? []).find((f) => f.id === g.frameworkId)?.name ?? "";
  const pay = g.payments.map((w) => `<tr><td class="num">${esc(shortDate(w.paidDate))}</td><td>${w.instalmentNumber === "" ? "One payment" : `${esc(w.instalmentNumber)}${/^\d+$/.test(String(w.instalmentCount)) ? ` of ${esc(String(w.instalmentCount))}` : ""}`}</td><td class="num">${esc(money(Number.isFinite(lineValue(w)) ? lineValue(w) : 0, w.currency ?? cur))}</td><td>${w.status === "excluded" ? '<span class="pill review">Excluded</span>' : '<span class="pill ready">Counted</span>'}</td></tr>`).join("");
  return `<section class="gw-card"><h3>The gift</h3><div class="fgrid two">
      ${row("Donor", `${esc(g.supporterName)} <span class="muted">${esc(g.supporterId)}</span>`)}
      ${row("Gave for", `${esc(g.itemName)}${g.parts > 1 ? ` <span class="muted">×${g.parts}</span>` : ""}`)}
      ${row("Value (reference)", esc(money(total, cur)))}
      ${row("Plan", plan)}
      ${row("Paid", `${esc(shortDate(g.firstPaid))}${g.lastPaid && g.lastPaid !== g.firstPaid ? ` → ${esc(shortDate(g.lastPaid))}` : ""}`)}
      ${row("Project the donor chose", esc(g.projectName))}
      ${row("Workflow", esc(wf))}
      ${row("Cause", esc(first?.cause ?? ""))}
      ${row("Tribute", esc(first?.tribute ?? ""))}
    </div></section>
    <section class="gw-card"><h3>Who delivers it, and what it funds</h3><div class="fgrid two">
      ${row("Assigned to", `${esc(partner)}${batch !== undefined ? ` <span class="muted">Batch ${batch}</span>` : ""}`)}
      ${row("Funds", funds)}
    </div></section>
    <section class="gw-card"><h3>Payments (${g.payments.length})</h3><div class="tablewrap"><table><thead><tr><th class="num">Paid</th><th>Instalment</th><th class="num">Value</th><th>Counted</th></tr></thead><tbody>${pay}</tbody></table></div></section>
    ${timelineCard(v, "gift", key)}`;
}

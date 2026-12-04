/**
 * outcome-window.ts
 *
 * What it does: an outcome's own window (DECISIONS 498): what it is (benefit, type, project, who delivers it, where), how far it is funded, every gift
 * that funds it with a way to open each, what happened month by month, and its history. Before, a row of the Outcomes list opened a gift, though an
 * outcome is a thing in its own right and may be funded by several gifts.
 * Who calls it: app/windows/outcome-window-events.ts, which draws it outside the page. Depends on: outcome-rows.ts (the same rows as the list), the pie of the list, the history card, esc.
 * Pure: a View and an outcome's reference in, HTML out. "" when the outcome is not there.
 *
 * Rules:
 * - Rule: the figures are the list's own: the same rows, worked out once, so the window can never disagree with the line that opened it.
 * - Rule: a donor is shown by name and gift only, as on the list. No contact detail is shown here.
 * - Rule: each funding gift opens in the gift's own window, so nothing about a gift is repeated or changed here.
 */

import { giftKeyOfAllocationKey } from "../../modules/07-beneficiaries/implementation";
import { shortDate } from "../shared/dates";
import { info } from "../shared/info";
import { esc, type View } from "../shared/pages";
import { timelineCard } from "../timeline/timeline-card";
import { NAME, pie } from "./outcome-records-page";
import { outcomeData } from "./outcome-rows";

const s = (n: number): string => (n === 1 ? "" : "s");

export function outcomeWindowHtml(v: View, ref: string): string {
  const d = outcomeData(v), r = d.all.find((x) => x.ref === ref);
  if (!r) return "";
  const row = (label: string, value: string, wide = false): string => (value === "" ? "" : `<div class="f${wide ? " w" : ""}"><span>${label}</span><div>${value}</div></div>`);
  const benefit = d.itemName.get(r.itemId) ?? r.itemId;
  const givers = r.contributors.filter((c) => c.gift);
  const placeKey = (v.allocations?.records ?? []).find((p) => p.outcomeRef === r.ref && p.atSite)?.atSite ?? "";
  const stage = r.live ? `<span class="pill stage st-allocated">Allocated</span>` : `<span class="pill muted">Ended</span>`;
  const funded = `<span class="gt-fig">${r.funded}%${info(`It holds <b>${r.parts}</b> of the <b>${r.whole}</b> unit${s(r.whole)} that make one whole outcome, counting only the instalments paid so far.`, "how far it is funded")}</span><div class="bar"><span style="width:${Math.min(100, r.funded)}%"></span></div>`;
  const gifts = givers.map((c) => {
    const g = c.gift!;
    return `<tr><td>${esc(g.donor)}</td><td>${g.once ? "One payment" : "Recurring"}</td><td class="num">${g.paid}${g.once ? "" : ` of ${g.planned ?? "\u221E"}`}</td><td class="num">${c.parts}</td><td>${c.live ? `<span class="pill ready">Funding it</span>` : `<span class="pill muted">Ended</span>`}${g.look ? ` <span class="pill review">Needs a look</span>` : ""}</td><td class="acts"><button type="button" data-ow-gift="${esc(giftKeyOfAllocationKey(c.key))}">Open the gift</button></td></tr>`;
  }).join("");
  const months = r.cells.map((c) => `<span class="ow-m">${pie(c.slots, `${NAME[Number(c.month.slice(5, 7)) - 1]} ${c.month.slice(0, 4)}`)}<small>${NAME[Number(c.month.slice(5, 7)) - 1]}</small></span>`).join("");
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="ow-title" data-outcome-close="overlay"><div class="pf-box">
    <header role="none" class="gw-head"><div><h2 id="ow-title">${esc(benefit)} <span class="muted">${esc(r.ref)}</span></h2><div class="gw-sub muted">${[d.typeOf(r.itemId), d.projectName(r.giftProjectId), d.partnerName(r.partnerId)].filter((x) => x !== "").map(esc).join(" \u00B7 ")}</div></div><button type="button" data-outcome-close="x" aria-label="Close">Close</button></header>
    <div class="pf-body gw ow-body">
      <div class="fgrid gw-hero">${row("Funded", funded)}${row("Stage", `${stage}${r.live ? "" : `<div class="muted">${esc(`${shortDate(r.endedOn)}: ${r.why}`)}</div>`}`)}${row("Since", esc(shortDate(r.since)))}${row("Funded by", `${givers.length} gift${s(givers.length)}`)}</div>
      <section class="gw-card"><h3>The outcome</h3><div class="fgrid two">
        ${row("Benefit", esc(benefit))}${row("Type", esc(d.typeOf(r.itemId)))}${row("Project", esc(d.projectName(r.giftProjectId)))}${row("Delivered by", esc(d.partnerName(r.partnerId)))}
        ${row("Delivered at", esc(placeKey))}${row("Taken from", r.stockId ? esc(d.stockName(r.stockId)) : "")}${row("Failed payments", r.missed > 0 ? `<span class="pill review">${r.missed} month${s(r.missed)} with a unit missed</span>` : "")}
      </div></section>
      <section class="gw-card"><h3>Month by month</h3><div class="ow-months">${months}</div></section>
      <section class="gw-card"><h3>Gifts that fund it (${givers.length})</h3>${givers.length ? `<div class="tablewrap"><table class="subtable"><thead><tr><th>Donor</th><th>Gift</th><th class="num">Paid</th><th class="num">Units</th><th>State</th><th class="actcol"><span class="sr-only">Actions</span></th></tr></thead><tbody>${gifts}</tbody></table></div>` : `<p class="muted">No gift funds it now.</p>`}</section>
      ${timelineCard(v, "outcome", r.ref)}
    </div></div></div>`;
}

/**
 * release-approvals.ts
 *
 * What it does: the "Release approvals" tab of the Allocate page (DECISIONS 339): the sponsors who are behind on payment for longer than the grace days, so a manager can release the place or keep waiting a number of days. It also lists the gifts that are behind but still inside the grace days (a warning only), those being kept waiting, and the latest releases.
 * Who calls it: app/allocation/allocate-page.ts. The buttons (data-rel) are handled in app/allocation/release-events.ts. Depends on: modules/09-allocation/missed-payment.ts (the rule, pure) and View from app/shared/pages.ts.
 * Data flow: the server sends `behind` (days overdue by gift), `releases` (the gifts to decide on), `releaseHolds` and `releaseLog`. This file only draws them. A manager's choice goes back as `rel-approve` or `rel-wait`, and the server checks it again.
 */

import { paymentState } from "../../modules/09-allocation/missed-payment";
import { isActive } from "../../modules/09-allocation/allocation";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";

// --- Lookups for one gift ---
interface Line { key: string; days: number; who: string; partner: string; gift: string; sponsor: string }

function lines(v: View, keys: { key: string; days: number }[]): Line[] {
  const held = (v.allocations?.records ?? []).filter(isActive);
  const people = v.beneficiaries?.records ?? [];
  const enrolments = v.enrolments?.records ?? [];
  const partners = v.projects ?? [];
  return keys.map(({ key, days }) => {
    const rec = held.find((r) => r.key === key && r.kind === "beneficiary");
    const enr = enrolments.find((e) => e.id === rec?.enrolmentId);
    const asg = (v.assignments?.records ?? []).find((a) => a.key === key);
    const wo = v.workOrders.find((w) => `sub:${w.subscriptionId}` === key);
    return { key, days, who: people.find((b) => b.id === enr?.beneficiaryId)?.name ?? "", partner: partners.find((p) => p.id === asg?.partnerId)?.name ?? "", gift: wo?.itemName ?? "", sponsor: wo?.supporterName ?? "" };
  });
}

// --- The tab ---
// How many gifts wait for a decision, for the tab's count.
export const releaseCount = (v: View): number => (v.releases ?? []).length;

export function releaseTab(v: View): string {
  const grace = v.graceDays ?? 15;
  const behind = v.behind ?? {};
  const asked = lines(v, v.releases ?? []);
  const inGrace = lines(v, Object.entries(behind).filter(([k, d]) => paymentState(d, grace) === "behind" && (v.allocations?.records ?? []).some((r) => r.key === k && r.kind === "beneficiary" && isActive(r))).map(([key, days]) => ({ key, days })));
  const waiting = (v.releaseHolds ?? []).map((h) => ({ ...h, ...(lines(v, [{ key: h.key, days: behind[h.key] ?? 0 }])[0] as Line) }));
  const can = v.canDecideReleases !== false;
  const who = (l: Line): string => `<b>${esc(l.who || "A place")}</b><br><span class="muted">${esc(l.partner)}</span>`;
  const gift = (l: Line): string => `${esc(l.gift)}<br><span class="muted">${esc(l.sponsor)}</span>`;
  const decide = (l: Line): string => can
    ? `<span class="rel-act"><button type="button" class="primary" data-rel="approve" data-key="${esc(l.key)}">Release the place</button><span class="rel-days"><button type="button" data-rel="wait" data-key="${esc(l.key)}">Keep waiting</button> for <input type="number" min="1" max="90" value="7" inputmode="numeric" data-rel-days="${esc(l.key)}" aria-label="Days to keep waiting"> days</span></span>`
    : '<span class="muted">A manager decides</span>';
  const table = (rows: string, head: string): string => `<div class="tablewrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const askedRows = asked.map((l) => `<tr><td>${who(l)}</td><td>${gift(l)}</td><td class="num"><b>${l.days}</b> days</td><td>${decide(l)}</td></tr>`).join("");
  const graceRows = inGrace.sort((a, b) => b.days - a.days).map((l) => `<tr><td>${who(l)}</td><td>${gift(l)}</td><td class="num">${l.days} of ${grace} days</td></tr>`).join("");
  const waitRows = waiting.map((h) => `<tr><td>${who(h)}</td><td>${gift(h)}</td><td class="num">${h.days} days</td><td>Until ${esc(shortDate(h.until))}<br><span class="muted">${esc(h.by)}</span></td></tr>`).join("");
  const done = (v.releaseLog ?? []).slice(-8).reverse().map((r) => `<li>${esc(shortDate(r.at))}: released after ${r.daysOverdue} days, by ${esc(r.by)}</li>`).join("");
  return `<div class="card"><h2>Release approvals <span class="muted">(${asked.length})</span></h2>
    <p class="muted">A sponsor whose payment is more than ${grace} days late. Nothing is released by itself: release the place, or keep waiting for a number of days if the sponsor has said the payment is coming. A payment that arrives takes the gift off this list.</p>
    ${asked.length ? table(askedRows, "<th>Beneficiary</th><th>Gift</th><th class=\"num\">Overdue</th><th>Decision</th>") : '<div class="empty">No sponsor is behind for longer than the grace days.</div>'}
    ${inGrace.length ? `<h3>Behind, inside the ${grace} days <span class="muted">(${inGrace.length})</span></h3><p class="muted">The place is kept and the reports carry on, with a reminder that payments must go through.</p>${table(graceRows, '<th>Beneficiary</th><th>Gift</th><th class="num">Behind</th>')}` : ""}
    ${waiting.length ? `<h3>Being kept waiting <span class="muted">(${waiting.length})</span></h3>${table(waitRows, '<th>Beneficiary</th><th>Gift</th><th class="num">Overdue</th><th>Asked again</th>')}` : ""}
    ${done ? `<h3>Latest releases</h3><ul class="plain">${done}</ul>` : ""}</div>`;
}

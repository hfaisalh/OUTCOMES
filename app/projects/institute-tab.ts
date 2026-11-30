/**
 * institute-tab.ts
 *
 * What it does: the Benefits received tab of a top cluster (DECISIONS 375): what the institute has received, by benefit and delivering partner, with people, outcomes, gifts and their value for reference.
 * Who calls it: app/projects/clusters-tab.ts. Depends on: modules/09-allocation/received.ts and the shared money and escape helpers. Pure: values in, HTML out.
 * Data flow: the cluster and what the app holds in; the table out. Staff only: a partner never sees this.
 */

import { siteKey } from "../../modules/06-projects/institutes";
import { benefitsReceived, type ReceivedInput } from "../../modules/09-allocation/received";
import { money } from "../gifts/gift-money";
import { esc } from "../shared/pages";

export type InstituteData = ReceivedInput & { itemNames: Record<string, string>; partnerNames: Record<string, string> };

const values = (v: Record<string, number>): string => Object.entries(v).map(([c, n]) => esc(money(Math.round(n * 100) / 100, c))).join(" + ") || '<span class="muted">None yet</span>';

export function instituteTabHtml(projectId: string, clusterId: string, data: InstituteData): string {
  const rows = benefitsReceived(siteKey(projectId, clusterId), data);
  if (rows.length === 0) return `<section><p class="muted">Nothing is recorded here yet. Sponsorships count when a beneficiary is enrolled in this cluster, or in a cluster that takes place here. Outcomes (a pump, solar panels) count when "Delivered at" on the Outcomes page names this institute.</p></section>`;
  const total: Record<string, number> = {};
  for (const r of rows) for (const [c, n] of Object.entries(r.value)) total[c] = (total[c] ?? 0) + n;
  return `<section><p class="muted">What this institute has now, from every project. Values are the payments received so far, for reference only. Only your staff see this.</p>
    <div class="tablewrap"><table class="subtable"><thead><tr><th>Benefit</th><th>Delivered by</th><th class="num">People</th><th class="num">Outcomes</th><th class="num">Gifts</th><th class="num">Value</th></tr></thead>
    <tbody>${rows.map((r) => `<tr><td>${esc(data.itemNames[r.itemId] ?? r.itemId)}</td><td>${r.partnerId ? esc(data.partnerNames[r.partnerId] ?? r.partnerId) : '<span class="muted">No partner named</span>'}</td><td class="num">${r.people || "-"}</td><td class="num">${r.outcomes || "-"}</td><td class="num">${r.gifts || "-"}</td><td class="num">${values(r.value)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><th scope="row" colspan="5">Total value</th><td class="num"><b>${values(total)}</b></td></tr></tfoot></table></div></section>`;
}

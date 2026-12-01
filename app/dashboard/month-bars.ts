/**
 * month-bars.ts
 *
 * What it does: draws payments received each month, stacked by benefit, with a legend, totals and a table (DECISIONS 406).
 * Who calls it: app/dashboard/dashboard-page.ts. Depends on: the monthly figures (modules/17-dashboard/flow.ts) and the colours of dash-charts.ts. Pure: figures in, SVG out.
 */

import { OTHER_BENEFITS, type MonthStack } from "../../modules/17-dashboard/flow";
import { CATEGORICAL, NEUTRAL } from "./dash-charts";
import { esc } from "../shared/pages";

const W = 1000, H = 260, LEFT = 44, TOP = 22, BOTTOM = 26;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (m: string): string => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(2, 4)}`;
const n = (x: number): string => x.toLocaleString("en-GB");
const nice = (x: number): number => { const p = 10 ** Math.floor(Math.log10(Math.max(1, x))); return [1, 2, 4, 5, 10].map((k) => k * p).find((v) => v >= x) ?? x; };

export function monthBars(s: MonthStack): string {
  const totals = s.months.map((_, i) => s.series.reduce((t, x) => t + x.values[i]!, 0));
  if (totals.every((t) => t === 0)) return `<p class="muted">No payment in the last twelve months.</p>`;
  const colour = (i: number): string => (s.series[i]!.label === OTHER_BENEFITS ? NEUTRAL : CATEGORICAL[i % CATEGORICAL.length]!);
  const max = nice(Math.max(...totals)), room = H - TOP - BOTTOM, step = (W - LEFT) / s.months.length, width = Math.min(46, step * 0.62);
  const y = (v: number): number => TOP + room - (v / max) * room;
  const grid = [0, 0.5, 1].map((k) => `<line class="lc-grid" x1="${LEFT}" x2="${W}" y1="${y(max * k)}" y2="${y(max * k)}"/><text class="lc-tick" x="${LEFT - 8}" y="${y(max * k) + 4}" text-anchor="end">${n(max * k)}</text>`).join("");
  const bars = s.months.map((m, i) => {
    const x = LEFT + i * step + (step - width) / 2;
    let base = 0;
    const parts = s.series.map((series, k) => {
      const v = series.values[i]!;
      if (v === 0) return "";
      const top = y(base + v), h = Math.max(1, y(base) - top - 2);
      base += v;
      return `<rect x="${x}" y="${top}" width="${width}" height="${h}" rx="3" fill="${colour(k)}"><title>${esc(`${label(m)}, ${series.label}: ${n(v)}`)}</title></rect>`;
    }).join("");
    return `<g class="mb-col">${parts}${totals[i] ? `<text class="mb-total" x="${x + width / 2}" y="${y(totals[i]!) - 6}" text-anchor="middle">${n(totals[i]!)}</text>` : ""}<text class="lc-tick" x="${x + width / 2}" y="${H - 8}" text-anchor="middle">${label(m)}</text></g>`;
  }).join("");
  const legend = `<ul class="mb-legend">${s.series.map((x, i) => `<li><span class="dash-sw" style="background:${colour(i)}" aria-hidden="true"></span>${esc(x.label)} <b>${n(x.values.reduce((t, v) => t + v, 0))}</b></li>`).join("")}</ul>`;
  const rows = s.months.map((m, i) => `<tr><td>${label(m)}</td>${s.series.map((x) => `<td class="num">${n(x.values[i]!)}</td>`).join("")}<td class="num"><b>${n(totals[i]!)}</b></td></tr>`).join("");
  return `${legend}<div class="rv-scroll"><svg class="mb" viewBox="0 0 ${W} ${H}" role="img" aria-label="Payments received each month by benefit. The table below gives every figure.">${grid}${bars}</svg></div>
    <details class="dash-tbl"><summary>View as a table</summary><div class="tablewrap"><table><thead><tr><th>Month</th>${s.series.map((x) => `<th class="num">${esc(x.label)}</th>`).join("")}<th class="num">All</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}

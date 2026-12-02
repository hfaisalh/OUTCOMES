/**
 * month-bars.ts
 *
 * What it does: draws payments received each month as one straight bar for the month, coloured by benefit in soft blends, with a legend, totals and a table (DECISIONS 406, 408).
 * Rule (DECISIONS 412): each month and each legend entry carries what it is (data-mb-month, data-mb-series), and its name is a real button for the keyboard and a screen reader, so app/dashboard/flow-open.ts can open its gifts.
 * Who calls it: app/dashboard/dashboard-page.ts. Depends on: the monthly figures (modules/17-dashboard/flow.ts) and the colours of dash-charts.ts. Pure: figures in, HTML out.
 */

import { OTHER_BENEFITS, type MonthStack } from "../../modules/17-dashboard/flow";
import { CATEGORICAL, faded, NEUTRAL } from "./dash-charts";
import { esc } from "../shared/pages";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (m: string): string => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(2, 4)}`;
const short = (m: string): string => MONTHS[Number(m.slice(5)) - 1]!;
const n = (x: number): string => x.toLocaleString("en-GB");
const BLEND = 3; // per cent of the bar over which one colour fades into the next

// One gradient from the bottom up: each benefit's share of the month, fading into the next.
export function blend(parts: { value: number; colour: string }[]): string {
  const shown = parts.filter((p) => p.value > 0);
  const total = shown.reduce((t, p) => t + p.value, 0);
  let at = 0;
  const stops = shown.flatMap((p, i) => {
    const from = at, to = at + (p.value / total) * 100;
    at = to;
    const fade = Math.min(BLEND / 2, (to - from) / 3);
    const a = i === 0 ? 0 : from + fade, b = i === shown.length - 1 ? 100 : to - fade;
    return [`${p.colour} ${a.toFixed(1)}%`, `${p.colour} ${b.toFixed(1)}%`];
  });
  return `linear-gradient(to top,${stops.join(",")})`;
}

export function monthBars(s: MonthStack): string {
  const totals = s.months.map((_, i) => s.series.reduce((t, x) => t + x.values[i]!, 0));
  const max = Math.max(...totals);
  if (!(max > 0)) return `<p class="muted">No payment in the last twelve months.</p>`;
  const colour = (i: number): string => faded(s.series[i]!.label === OTHER_BENEFITS ? NEUTRAL : CATEGORICAL[i % CATEGORICAL.length]!);
  const cols = s.months.map((m, i) => {
    const words = totals[i] ? `${label(m)}: ${n(totals[i]!)}. ${s.series.filter((x) => x.values[i]! > 0).map((x) => `${x.label} ${n(x.values[i]!)}`).join(", ")}` : `${label(m)}: none`;
    const bar = totals[i] ? `<i style="height:${((totals[i]! / max) * 100).toFixed(1)}%;background:${blend(s.series.map((x, k) => ({ value: x.values[i]!, colour: colour(k) })))}"></i>` : "";
    // The whole column opens its gifts with a mouse; the month's name is the real button, for the keyboard and a screen reader.
    return `<li title="${esc(words)}${totals[i] ? ". Click to open these gifts" : ""}"${totals[i] ? ` data-mb-month="${m}"` : ""}><span class="mb-total">${totals[i] ? n(totals[i]!) : ""}</span><span class="mb-track">${bar}</span>${totals[i] ? `<button type="button" class="mb-month mb-open" data-mb-month="${m}" aria-label="${esc(short(m))}: open its ${n(totals[i]!)} gifts">${short(m)}</button>` : `<span class="mb-month">${short(m)}</span>`}</li>`;
  }).join("");
  const legend = `<ul class="mb-legend">${s.series.map((x, i) => `<li><button type="button" class="mb-key" data-mb-series="${esc(x.label)}" title="Open these gifts"><span class="dash-sw" style="background:${colour(i)}" aria-hidden="true"></span>${esc(x.label)} <b>${n(x.values.reduce((t, v) => t + v, 0))}</b></button></li>`).join("")}</ul>`;
  const rows = s.months.map((m, i) => `<tr><td>${label(m)}</td>${s.series.map((x) => `<td class="num">${n(x.values[i]!)}</td>`).join("")}<td class="num"><b>${n(totals[i]!)}</b></td></tr>`).join("");
  return `${legend}<ol class="mb" aria-label="${esc(`Payments each month, ${label(s.months[0]!)} to ${label(s.months[s.months.length - 1]!)}. The table below gives every figure.`)}">${cols}</ol>
    <details class="dash-tbl"><summary>View as a table</summary><div class="tablewrap"><table><thead><tr><th>Month</th>${s.series.map((x) => `<th class="num">${esc(x.label)}</th>`).join("")}<th class="num">All</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}

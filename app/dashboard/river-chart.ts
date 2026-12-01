/**
 * river-chart.ts
 *
 * What it does: draws the river chart (DECISIONS 406): three columns joined by flowing bands, thick in proportion to the number of gifts, with a table of the same figures.
 * Who calls it: app/dashboard/dashboard-page.ts. Depends on: the flow figures (modules/17-dashboard/flow.ts) and the colours of dash-charts.ts. Pure: figures in, SVG out, no library.
 *
 * Rules:
 * - Rule: identity is never by colour alone: every block is labelled with its name and number, and there is a table.
 * - Rule: how a gift is paid and the benefits take the categorical colours in a fixed order; where a gift stands takes one hue, light to dark, because those steps have an order.
 */

import type { Flow } from "../../modules/17-dashboard/flow";
import { OTHER_BENEFITS } from "../../modules/17-dashboard/flow";
import { CATEGORICAL, NEUTRAL, ORDINAL } from "./dash-charts";
import { esc } from "../shared/pages";

const W = 1000, H = 440, BAR = 16, GAP = 10, LABEL = 16, TOP = 28;
const X = [4, 450, W - BAR - 4];
const n = (x: number): string => x.toLocaleString("en-GB");

function colours(f: Flow): string[] {
  const seen = [0, 0, 0];
  return f.nodes.map((node) => {
    const i = seen[node.col]!++;
    if (node.label === OTHER_BENEFITS) return NEUTRAL;
    if (node.col === 0) return [CATEGORICAL[6]!, CATEGORICAL[2]!, CATEGORICAL[4]!][i % 3]!;
    if (node.col === 1) return CATEGORICAL[i % CATEGORICAL.length]!;
    return ORDINAL[Math.min(ORDINAL.length - 1, i)]!;
  });
}

export function riverChart(f: Flow, heads: [string, string, string]): string {
  if (f.total === 0) return `<p class="muted">No gift has been routed yet. Once gifts are routed, they flow in here.</p>`;
  const cols = [0, 1, 2].map((c) => f.nodes.map((node, i) => ({ node, i })).filter((x) => x.node.col === c));
  // One scale for all columns, so a band keeps its width from end to end.
  const scale = Math.min(...cols.map((c) => (H - TOP - GAP * (c.length - 1) - c.filter((x) => x.node.value < f.total * 0.04).length * LABEL) / f.total));
  const box = new Map<number, { x: number; y: number; h: number }>();
  for (const [c, list] of cols.entries()) {
    let y = TOP;
    for (const { node, i } of list) {
      const h = Math.max(2, node.value * scale);
      const slot = Math.max(h, LABEL);
      box.set(i, { x: X[c]!, y: y + (slot - h) / 2, h });
      y += slot + GAP;
    }
  }
  const fill = colours(f);
  const outAt = new Map<number, number>(), inAt = new Map<number, number>();
  const bands = f.links.map((l, k) => {
    const a = box.get(l.from)!, b = box.get(l.to)!;
    const ha = (l.value / f.nodes[l.from]!.value) * a.h, hb = (l.value / f.nodes[l.to]!.value) * b.h;
    const y1 = a.y + (outAt.get(l.from) ?? 0), y2 = b.y + (inAt.get(l.to) ?? 0);
    outAt.set(l.from, (outAt.get(l.from) ?? 0) + ha);
    inAt.set(l.to, (inAt.get(l.to) ?? 0) + hb);
    const x1 = a.x + BAR, x2 = b.x, mid = (x1 + x2) / 2;
    const words = `${f.nodes[l.from]!.label} to ${f.nodes[l.to]!.label}: ${n(l.value)}`;
    return `<linearGradient id="rv${k}" gradientUnits="userSpaceOnUse" x1="${x1}" x2="${x2}"><stop offset="0" stop-color="${fill[l.from]}"/><stop offset="1" stop-color="${fill[l.to]}"/></linearGradient>
      <path class="rv-band" fill="url(#rv${k})" d="M${x1} ${y1}C${mid} ${y1},${mid} ${y2},${x2} ${y2}V${y2 + hb}C${mid} ${y2 + hb},${mid} ${y1 + ha},${x1} ${y1 + ha}Z"><title>${esc(words)}</title></path>`;
  }).join("");
  const blocks = f.nodes.map((node, i) => {
    const b = box.get(i)!, left = node.col === 2;
    return `<rect x="${b.x}" y="${b.y}" width="${BAR}" height="${b.h}" rx="3" fill="${fill[i]}"><title>${esc(node.label)}: ${n(node.value)}</title></rect>
      <text class="rv-label" x="${left ? b.x - 8 : b.x + BAR + 8}" y="${b.y + b.h / 2 + 4}" text-anchor="${left ? "end" : "start"}">${esc(node.label)} <tspan class="rv-num">${n(node.value)}</tspan></text>`;
  }).join("");
  const titles = heads.map((h, c) => `<text class="rv-head" x="${c === 2 ? W - 4 : X[c]}" y="14" text-anchor="${c === 2 ? "end" : "start"}">${esc(h)}</text>`).join("");
  const rows = f.links.map((l) => `<tr><td>${esc(f.nodes[l.from]!.label)}</td><td>${esc(f.nodes[l.to]!.label)}</td><td class="num">${n(l.value)}</td></tr>`).join("");
  return `<div class="rv-scroll"><svg class="rv" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${n(f.total)} gifts flowing from ${heads[0]} to ${heads[1]} to ${heads[2]}. The table below gives every figure.`)}"><g>${bands}</g>${blocks}${titles}</svg></div>
    <details class="dash-tbl"><summary>View as a table</summary><table><thead><tr><th>From</th><th>To</th><th class="num">Gifts</th></tr></thead><tbody>${rows}</tbody></table></details>`;
}

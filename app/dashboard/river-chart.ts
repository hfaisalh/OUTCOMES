/**
 * river-chart.ts
 *
 * What it does: draws the river chart (DECISIONS 406, 408, 411, five phases from 434): columns joined by flowing bands, thick in proportion to the number of gifts or to their value, with a table of the same figures.
 * Who calls it: app/dashboard/dashboard-page.ts. Depends on: the flow figures (modules/17-dashboard/flow.ts), the colours of dash-charts.ts and the money format of app/gifts/gift-money.ts. Pure: figures in, HTML out, no library.
 *
 * Rules:
 * - Rule (DECISIONS 408): only the bands and blocks stretch with the card. Names and numbers are ordinary page text, so they stay the app's own size on any screen.
 * - Rule: identity is never by colour alone: every block is labelled with its name and number, and there is a table.
 * - Rule (DECISIONS 410): "Other benefits" says what it holds: a line under the chart names each one with its count, and so does the label's hover.
 * - Rule (DECISIONS 412): every name, band and folded benefit opens the Gifts list with only its gifts (app/dashboard/flow-open.ts). The names are buttons, so a keyboard reaches them too.
 * - Rule: names (how a gift is paid, benefits, partners) take the categorical colours in a fixed order; a column of steps (delivered, complete) takes one hue, light to dark, because its steps have an order; a folded block and a gift that is not there yet are grey.
 */

import type { Flow } from "../../modules/17-dashboard/flow";
import { OTHER_BENEFITS } from "../../modules/17-dashboard/flow";
import { CATEGORICAL, faded, NEUTRAL, ORDINAL } from "./dash-charts";
import { esc } from "../shared/pages";
import { money } from "../gifts/gift-money";

// What the bands measure: a count of gifts, or their value in one currency (DECISIONS 411).
export type RiverMeasure = { by: "gifts" } | { by: "value"; currency: string };

// The drawing's own units: 1000 across (stretched to the card) and H down (the card shows it H pixels high).
const W = 1000, H = 300, BAR = 9, GAP = 8, LABEL = 16;
// Rule (DECISIONS 422, 434): the columns are spread evenly across the full width, however many there are (five phases on the Dashboard).
const colsOf = (f: Flow): number => Math.max(3, ...f.nodes.map((n) => n.col + 1));
const xOf = (c: number, ncol: number): number => Math.round((c * (W - BAR)) / (ncol - 1));

function colours(f: Flow): string[] {
  const seen: number[] = [];
  return f.nodes.map((node) => {
    const i = seen[node.col] ?? 0;
    seen[node.col] = i + 1;
    if (node.quiet) return faded(NEUTRAL); // a folded block, or a gift that is not there yet
    if (node.step !== undefined) return faded(ORDINAL[Math.round(node.step * (ORDINAL.length - 1))]!); // a column of steps: one hue, light to dark as more is done
    if (node.col === 0) return faded([CATEGORICAL[6]!, CATEGORICAL[2]!, CATEGORICAL[4]!][i % 3]!);
    return faded(CATEGORICAL[(i + (node.col === 1 ? 0 : 3)) % CATEGORICAL.length]!); // benefits, then partners from another point in the same fixed order
  });
}

// "Hifz 12, Small Pump 8": the benefits folded into Other benefits, largest first.
const otherText = (f: Flow, n: (x: number) => string): string => f.other.map((o) => `${o.label} ${n(o.value)}`).join(", ");
// The same list as buttons, each opening the gifts of that one benefit.
const otherButtons = (f: Flow, n: (x: number) => string): string => f.other.map((o, i) => `<button type="button" class="flow-open" data-flow-other="${i}" title="Open these gifts">${esc(o.label)} ${n(o.value)}</button>`).join(", ");

export function riverChart(f: Flow, heads: string[], m: RiverMeasure = { by: "gifts" }): string {
  // Value is shown in whole units of money (for reference only, DECISIONS 81); a count as a plain number.
  const n = (x: number): string => (m.by === "value" ? money(Math.round(x), m.currency) : x.toLocaleString("en-GB"));
  if (f.total === 0) return `<p class="muted">${m.by === "value" ? "No value has been paid on the gifts to fulfil yet." : "No gift has been routed yet. Once gifts are routed, they flow in here."}</p>`;
  const ncol = Math.max(colsOf(f), heads.length); // every heading keeps its column, even when no gift has reached it yet (DECISIONS 486)
  const shownHeads = heads.length === ncol ? heads : ncol === 3 ? [heads[0]!, heads[1]!, heads[heads.length - 1]!] : heads;
  const cols = Array.from({ length: ncol }, (_, c) => f.nodes.map((node, i) => ({ node, i })).filter((x) => x.node.col === c));
  // One scale for all columns, so a band keeps its width from end to end. A small block still takes a line of text.
  const scale = Math.min(...cols.filter((c) => c.length > 0).map((c) => (H - GAP * (c.length - 1) - c.filter((x) => x.node.value < f.total * 0.08).length * LABEL) / f.total));
  const box = new Map<number, { x: number; y: number; h: number }>();
  for (const [c, list] of cols.entries()) {
    let y = 0;
    for (const { node, i } of list) {
      const h = Math.max(2, node.value * scale);
      const slot = Math.max(h, LABEL);
      box.set(i, { x: xOf(c, ncol), y: y + (slot - h) / 2, h });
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
    return `<linearGradient id="flow${k}" gradientUnits="userSpaceOnUse" x1="${x1}" x2="${x2}"><stop offset="0" style="stop-color:${fill[l.from]}"/><stop offset="1" style="stop-color:${fill[l.to]}"/></linearGradient>
      <path class="flow-band" data-flow-link="${k}" fill="url(#flow${k})" d="M${x1} ${y1}C${mid} ${y1},${mid} ${y2},${x2} ${y2}V${y2 + hb}C${mid} ${y2 + hb},${mid} ${y1 + ha},${x1} ${y1 + ha}Z"><title>${esc(words)}</title></path>`;
  }).join("");
  const blocks = f.nodes.map((node, i) => {
    const b = box.get(i)!;
    return `<rect x="${b.x}" y="${b.y}" width="${BAR}" height="${b.h}" style="fill:${fill[i]}"><title>${esc(node.label)}: ${n(node.value)}</title></rect>`;
  }).join("");
  const labels = f.nodes.map((node, i) => {
    const b = box.get(i)!, right = node.col === ncol - 1;
    const at = right ? `right:${((BAR + 6) / W) * 100}%` : `left:${((b.x + BAR + 6) / W) * 100}%`;
    const tip = node.label === OTHER_BENEFITS && f.other.length ? ` title="${esc(otherText(f, n))}"` : "";
    return `<button type="button" class="flow-label c${node.col}${right ? " cl" : ""}" data-flow-node="${i}"${tip || ` title="Open these gifts"`} style="${at};top:${((b.y + b.h / 2) / H) * 100}%">${esc(node.label)} <b>${n(node.value)}</b></button>`;
  }).join("");
  const rows = f.links.map((l) => `<tr><td>${esc(f.nodes[l.from]!.label)}</td><td>${esc(f.nodes[l.to]!.label)}</td><td class="num">${n(l.value)}</td></tr>`).join("");
  return `<div class="flow-scroll"><div class="flow"><div class="flow-heads">${shownHeads.map((h, c) => `<span style="${c === ncol - 1 ? "right:0" : `left:${((xOf(c, ncol)) / W) * 100}%`}">${esc(h)}</span>`).join("")}</div>
      <div class="flow-plot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(`${n(f.total)}${m.by === "value" ? " of gifts" : " gifts"} flowing from ${shownHeads.join(" to ")}. The table below gives every figure.`)}"><g>${bands}</g>${blocks}</svg>${labels}</div></div></div>
    ${f.other.length ? `<p class="muted flow-other"><b>${OTHER_BENEFITS}:</b> ${otherButtons(f, n)}</p>` : ""}
    <details class="dash-tbl"><summary>View as a table</summary><table><thead><tr><th>From</th><th>To</th><th class="num">${m.by === "value" ? "Value" : "Gifts"}</th></tr></thead><tbody>${rows}</tbody></table></details>`;
}

/**
 * workflow-flowchart.ts
 *
 * What it does: draws the flow chart of one workflow (DECISIONS 136 to 140, 347) as an inline SVG. Shape carries the type: a rectangle is a stage, a diamond is a process (someone acts or decides, and can say no). Rules hang above each step in blue and what it needs hangs below it in amber, each on its own dotted line. A circled tick is an acceptance or an approval, a circled cross a rejection, and the recurring icon the repeat.
 * It describes how the engine works, never a workflow's inputs: no figures, no item names. The words come from modules/16-rules/flow-steps.ts, so the chart and the Rules page cannot disagree. Each step opens its panel under the chart.
 * Who calls it: app/setup/workflows-page.ts. Depends on: the workflow (types and its switches), flow-steps.ts and the symbols of the Gifts list. Pure: it takes data and returns an SVG string.
 */

import { type FrameworkTemplate } from "../../modules/02-project-rules/categories";
import { flagOf, reportLoopOf } from "../../modules/02-project-rules/workflows";
import type { OutcomeType } from "../../modules/05-outcomes/outcome-types";
import { FLOW_STEPS, type FlowStep } from "../../modules/16-rules/flow-steps";

// --- Layout ---
// Steps sit on one spine. The two gaps that hold an accept tick are wider, so the tick is part of the journey. The chart is drawn in real pixels, never scaled, so the words stay one size: given the width it has, the steps and gaps grow to use it, and below the natural width it scrolls.
const H = 52, Y = 176, MID = Y + H / 2, DH = H + 20;
const W0 = 80, GAP0 = 16, GATE0 = 58, MARGIN = 26;
const gateAfter = (i: number): boolean => FLOW_STEPS[i]?.id === "confirm" || FLOW_STEPS[i]?.id === "review";
const NATURAL = 2 * MARGIN + FLOW_STEPS.length * W0 + (FLOW_STEPS.length - 3) * GAP0 + 2 * GATE0;
const GATE_MAX = 84, GAP_MAX = 64; // a gap that holds a tick stays short, however wide the card is, so the tick sits close to its step
export function layoutFor(width?: number): { W: number; x: number[]; total: number } {
  const n = FLOW_STEPS.length;
  const total = Math.max(width ?? NATURAL, NATURAL); // below its natural width the chart is shrunk by the page, never squeezed together
  const room = Math.max(0, total - NATURAL); // what the chart has beyond its natural size
  const W = W0 + Math.min(24, (room * 0.2) / n); // the boxes grow a little
  const f = 1 + Math.max(0, room - (W - W0) * n) / ((n - 3) * GAP0 + 2 * GATE0);
  const gate = Math.min(GATE0 * f, GATE_MAX); // the tick gaps grow only a little
  const gap = Math.min(GAP_MAX, Math.max(GAP0, (total - 2 * MARGIN - n * W - 2 * gate) / (n - 3))); // the other gaps take the rest
  const x: number[] = [];
  let at = (total - (n * W + (n - 3) * gap + 2 * gate)) / 2;
  FLOW_STEPS.forEach((_, i) => { x.push(at); at += W + (gateAfter(i) ? gate : gap); });
  return { W, x, total };
}
const idx = (id: string): number => FLOW_STEPS.findIndex((s) => s.id === id);
const isProcess = (i: number): boolean => FLOW_STEPS[i]?.kind === "process";
const LINE = 13;
const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Where a diamond's slanted edge, or a rectangle's straight edge, is at a distance from the centre.

// --- Icons, the same as the live chart and the Gifts list ---
const RECURRING = '<path d="M20 11a8 8 0 0 0-14.6-3.2M4.5 4.5v3.8h3.8"/><path d="M4 13a8 8 0 0 0 14.6 3.2M19.5 19.5v-3.8h-3.8"/>';
const badge = (x: number, y: number, ok: boolean, title: string): string => `<g transform="translate(${x} ${y}) scale(1.15)" class="fc-badge ${ok ? "ok" : "no"}"><title>${esc(title)}</title><circle r="8.5"/>${ok ? '<path d="M-4 0.5 L-1.2 3.3 L4 -2.6"/>' : '<path d="M-3.2 -3.2 L3.2 3.2 M3.2 -3.2 L-3.2 3.2"/>'}</g>`;
const loopBadge = (x: number, y: number, broken: boolean): string => `<g transform="translate(${x} ${y}) scale(1.15)" class="fc-badge loop${broken ? " off" : ""}"><title>${broken ? "The repeat ends" : "Repeats"}</title><circle r="8.5"/><g transform="translate(-6 -6) scale(.5)" class="fc-ri">${RECURRING}</g>${broken ? '<path class="slash" d="M-6 6L6-6"/>' : ""}</g>`;

// Text in the middle of a block, one line each, centred on x.
const block = (lines: string[], x: number, y: number, cls: string): string => `<text x="${x}" y="${y}" text-anchor="middle" class="fc-l ${cls}">${lines.map((t, k) => `<tspan x="${x}" dy="${k ? LINE : 0}">${esc(t)}</tspan>`).join(" ")}</text>`;

export interface FlowShow { rules: boolean; needs: boolean }

/**
 * Rule (DECISIONS 140, 347): a box carries only its title. The rules and needs hang outside it, in words that hold for any organisation. What this workflow decides (days, phases, switches) is set in the panel under the chart.
 * Clicking a step opens its panel: Work order 1, Assignment 2, Confirmation 3, Allocation and Delivery 4, Review 5, Report and Complete 6, Feedback 7, the repeat 8. Gift has none.
 * A step the workflow switches off (no review, no feedback) is drawn dashed. Feedback is dashed too, since it is not built yet.
 */
export function flowChart(fw: FrameworkTemplate, _type: OutcomeType | undefined, stage: number, show: FlowShow = { rules: true, needs: true }, width?: number): string {
  const { W, x: X, total: WIDTH } = layoutFor(width);
  const HALF = W / 2 + 5, nx = (i: number): number => X[i] as number, cx = (i: number): number => nx(i) + W / 2;
  const edgeDown = (i: number, off: number): number => (isProcess(i) ? MID + (DH / 2) * (1 - off / HALF) : Y + H);
  const step = (s: FlowStep): { skip: boolean; faint: boolean } => ({ skip: s.flag !== undefined && !flagOf(fw, s.flag), faint: !s.built });
  const parts: string[] = [`<text x="${MARGIN}" y="14" class="fc-h rl-t">${show.rules ? "RULES" : ""}</text>`];
  // The spine, with an arrow into and out of each tick.
  for (let i = 0; i < FLOW_STEPS.length - 1; i++) {
    const a = nx(i) + W, b = nx(i + 1), tick = gateAfter(i);
    if (tick) {
      const m = (a + b) / 2;
      parts.push(`<path d="M${a} ${MID} H${m - 11}" class="fc-edge"/><path d="M${m + 11} ${MID} H${b - 1}" class="fc-edge" marker-end="url(#fc-arrow)"/>${badge(m, MID, true, FLOW_STEPS[i]?.id === "confirm" ? "Accepted" : "Approved")}`);
    } else parts.push(`<path d="M${a} ${MID} H${b - 1}" class="fc-edge" marker-end="url(#fc-arrow)"/>`);
  }
  // The steps, each with its rules above and its needs below. Neighbours alternate in height so their words never touch.
  FLOW_STEPS.forEach((s, i) => {
    const c = cx(i), { skip, faint } = step(s), on = s.panel !== null && s.panel === stage && stage !== 8;
    const up = i % 2 === 0 ? 34 : 92, down = Y + H + 112 + (i % 2 === 0 ? 0 : 58), topEdge = isProcess(i) ? MID - DH / 2 : Y, botEdge = isProcess(i) ? MID + DH / 2 : Y + H;
    const cls = `fc-node${on ? " on" : ""}${skip || faint ? " muted" : ""}`;
    const shape = isProcess(i)
      ? `<path d="M${c} ${MID - DH / 2} L${c + HALF} ${MID} L${c} ${MID + DH / 2} L${c - HALF} ${MID} Z" class="${cls}"/>`
      : `<rect x="${nx(i)}" y="${Y}" width="${W}" height="${H}" rx="8" class="${cls}"/>`;
    const title = `<text x="${c}" y="${MID + 4}" text-anchor="middle" class="fc-t">${esc(s.title)}</text>`;
    const said = [s.title, ...(show.rules ? s.above : []), ...(show.needs ? s.below : [])].join(" "); // what a screen reader says is exactly the words that are shown, in the order they are shown
    const note = skip ? `<title>${esc(s.title)}: this workflow does not use this step</title>` : faint ? `<title>${esc(s.title)}: not built yet</title>` : "";
    const hang = (show.rules ? `<line x1="${c}" y1="${up + (s.above.length - 1) * LINE + 7}" x2="${c}" y2="${topEdge - 2}" class="fc-lr"/>${block(s.above, c, up, "rl")} ` : "")
      + (show.needs ? `<line x1="${c}" y1="${botEdge + 2}" x2="${c}" y2="${down - 12}" class="fc-ln"/>${block(s.below, c, down, "nd")}` : "");
    parts.push(s.panel === null
      ? `<g class="fc-fixed">${hang}${shape}${title}</g>`
      : `<g data-wf-stage="${s.panel}" class="fc-step" role="button" tabindex="0" aria-label="${esc(said)}">${note}${shape} ${title} ${hang}</g>`);
  });
  // The ways back and the way out sit under the row. They leave and arrive off-centre, so no dotted line crosses them.
  const under = (from: string, to: string, label: string, ic: (x: number, y: number) => string, dir: number): string => {
    const A = idx(from), B = idx(to), xa = cx(A) - dir * 18, xb = cx(B) + dir * 18, ya = edgeDown(A, 18), yb = edgeDown(B, 18), low = Math.max(ya, yb), mx = (xa + xb) / 2;
    return `<path d="M${xa} ${ya} C${xa} ${low + 46}, ${xb} ${low + 46}, ${xb} ${yb + 2}" class="fc-edge dashed" marker-end="url(#fc-arrow)"/>${ic(mx, low + 34)}<text x="${mx}" y="${low + 63}" text-anchor="middle" class="fc-lbl">${esc(label)}</text>`;
  };
  const back = under("confirm", "assign", "Reject: reassign", (x, y) => badge(x, y, false, "Rejected"), 1) + under("review", "delivery", "Reject: to partner", (x, y) => badge(x, y, false, "Rejected"), 1);
  // Rule (DECISIONS 317): a living workflow repeats from Complete back to Report while payments keep coming, and goes on to Feedback only when the gift stops or its plan ends.
  const R = idx("report"), C = idx("complete"), lx = (cx(R) + 18 + cx(C) - 18) / 2;
  const loopStep = (inner: string, aria: string): string => `<g data-wf-stage="8" class="fc-step fc-loopbtn${stage === 8 ? " on" : ""}" role="button" tabindex="0" aria-label="${esc(aria)}">${inner}</g>`;
  const loop = reportLoopOf(fw)
    ? `<path d="M${cx(C) - 18} ${Y} C${cx(C) - 18} ${Y - 36}, ${cx(R) + 18} ${Y - 36}, ${cx(R) + 18} ${Y - 2}" class="fc-edge loop" marker-end="url(#fc-arrow)"/>${loopStep(loopBadge(lx, Y - 27, false), "The repeat: click to set how often and for how long")}`
      + under("complete", "feedback", "Repeat ends", (x, y) => loopStep(loopBadge(x, y, true), "When the repeat ends: click to set the term of reporting"), -1).replace('class="fc-edge dashed"', 'class="fc-edge loop"')
    : "";
  const height = Y + H + 112 + 58 + 4 * LINE + 22;
  return `<svg class="fc" viewBox="0 0 ${WIDTH} ${height}" role="group" aria-label="The flow of this workflow"><defs><marker id="fc-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" class="fc-head"/></marker></defs>${parts.join("")}${back}${loop}<text x="${MARGIN}" y="${height - 4}" class="fc-h nd-t">${show.needs ? "NEEDS" : ""}</text></svg>`;
}

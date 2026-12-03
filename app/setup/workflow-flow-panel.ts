/**
 * workflow-flow-panel.ts
 *
 * What it does: the parts of the Workflows page that sit around the flow chart (DECISIONS 347): the two switches that show or hide the rules and the needs, the key that explains each symbol, and the card that says what the open step is, its rules, its needs and what happens when it goes wrong.
 * Who calls it: app/setup/workflows-page.ts. The switches (data-wf-layer) are handled in app/setup/workflow-events.ts. Depends on: modules/16-rules/flow-steps.ts (the words) and esc from app/shared/pages.ts. Pure: it returns HTML.
 * Data flow: the page keeps which layers are hidden in workflowSel.hide. The words come from flow-steps.ts, the same list the chart draws from, so the card and the chart cannot disagree.
 */

import { stepsToRead } from "../../modules/16-rules/flow-steps";
import { esc } from "../shared/pages";

// --- The two layers ---
export const layersShown = (hide: string[] | undefined): { rules: boolean; needs: boolean } => ({ rules: !(hide ?? []).includes("rules"), needs: !(hide ?? []).includes("needs") });

export function flowTools(hide: string[] | undefined): string {
  const on = layersShown(hide);
  const btn = (k: "rules" | "needs", label: string): string => `<button type="button" class="fc-tool ${k}" data-wf-layer="${k}" aria-pressed="${on[k]}"><i aria-hidden="true"></i>${label}</button>`;
  return `<div class="fc-tools" role="group" aria-label="Show on the chart">${btn("rules", "Rules")}${btn("needs", "Needs")}</div>`;
}

// --- The key ---
const RECURRING = '<path d="M20 11a8 8 0 0 0-14.6-3.2M4.5 4.5v3.8h3.8"/><path d="M4 13a8 8 0 0 0 14.6 3.2M19.5 19.5v-3.8h-3.8"/>';
const TICK = '<g class="fc-badge ok"><circle cx="13" cy="13" r="10"/><path d="M8.5 13.5 L11.8 16.5 L17.5 10"/></g>';
const CROSS = '<g class="fc-badge no"><circle cx="13" cy="13" r="10"/><path d="M9.5 9.5L16.5 16.5M16.5 9.5L9.5 16.5"/></g>';
const LOOP = (cut: boolean): string => `<g class="fc-badge loop${cut ? " off" : ""}"><circle cx="13" cy="13" r="10"/><g transform="translate(7 7) scale(.5)" class="fc-ri">${RECURRING}</g>${cut ? '<path class="slash" d="M7 19L19 7"/>' : ""}</g>`;
const ICONS: { svg: string; title: string; text: string }[] = [
  { svg: '<rect x="2" y="6" width="22" height="14" rx="5" class="fc-node"/>', title: "Stage", text: "Where the gift is, or what it has become." },
  { svg: '<path d="M2 13L13 3l11 10-11 10z" class="fc-node"/>', title: "Process", text: "A step where someone acts or decides, and can say no." },
  { svg: '<path d="M3 8h20M3 14h14" class="fc-lr"/>', title: "Rules", text: "What the step does and how it decides. Blue, above." },
  { svg: '<path d="M3 8h20M3 14h14" class="fc-ln"/>', title: "Needs", text: "What must be in place for the step to work. Amber, below." },
  { svg: TICK, title: "Accepted", text: "The partner accepts the batch. It is recorded, and nothing waits for it." },
  { svg: TICK, title: "Approved", text: "The organisation approves the work. The report waits for this one." },
  { svg: CROSS, title: "Rejected", text: "The work goes back to an earlier step, with the reason." },
  { svg: LOOP(false), title: "Repeats", text: "A gift that keeps being paid reports to the donor again on a cycle." },
  { svg: LOOP(true), title: "The repeat ends", text: "When the payments stop or the term ends, the gift moves on." },
  { svg: '<rect x="2" y="6" width="22" height="14" rx="5" class="fc-node muted"/>', title: "Dashed", text: "A step this workflow does not use, or one that is not built yet." },
];
export const flowKey = (): string => `<details class="fc-key"><summary>How to read this chart</summary><div class="fc-keygrid">${ICONS.map((k) => `<div class="fc-k"><svg viewBox="0 0 26 26" aria-hidden="true">${k.svg}</svg><div><b>${esc(k.title)}</b><span>${esc(k.text)}</span></div></div>`).join("")}</div></details>`;

// --- The card for the open step ---
export function flowCaption(stage: number): string {
  const steps = stepsToRead(stage);
  if (steps.length === 0) return "";
  return `<div class="fc-cap" aria-live="polite">${steps.map((s) => `<div class="fc-cap-step"><div class="fc-cap-main"><h3>${esc(s.title)} <span class="muted">${s.kind === "process" ? "a process" : "a stage"}${s.built ? "" : ", not built yet"}</span></h3><p>${esc(s.is)}</p></div>
    <div><h4 class="rl-t">RULES</h4><ul class="rl">${s.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>
    <div><h4 class="nd-t">NEEDS</h4><ul class="nd">${s.needs.map((n) => `<li>${esc(n)}</li>`).join("")}</ul><h4 class="muted">IF IT GOES WRONG</h4><p>${esc(s.wrong)}</p></div></div>`).join("")}</div>`;
}

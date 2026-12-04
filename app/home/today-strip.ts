/**
 * today-strip.ts
 *
 * What it does: the row under the doors on the Home page (DECISIONS 479): what needs a person now, each as one tile with its count that goes straight to the page where it is done. So a person who knows the work does not open a guide to reach it.
 * Who calls it: app/home/home-page.ts, when no door is open. Depends on: the steps of Work today (app/home/today-guide.ts) and esc. Pure: steps in, HTML out.
 * Data flow: the counts are the same ones the Work today door shows, worked out once on the Home page. A tile is a button with data-page, which the shell already handles.
 */

import { esc } from "../shared/pages";
import type { GuideStep } from "./setup-steps";

// --- The row ---
/** Rule: only what has something to do is shown, in the order a gift travels. With nothing to do the row says so in one calm line. */
export function todayStripHtml(steps: GuideStep[]): string {
  const todo = steps.filter((s) => !s.done);
  if (!todo.length) return `<section class="hn" aria-label="Needs you now"><p class="hn-clear"><span aria-hidden="true">&#10003;</span> Nothing needs a person right now.</p></section>`;
  const tiles = todo.map((s, i) => `<button type="button" class="hn-t" data-page="${esc(s.page)}" style="--i:${i}" title="${esc(s.found)}">
      <b class="hn-n">${esc(s.badge ?? "")}</b><span class="hn-w">${esc(s.title)}</span><span class="hn-go">${esc(s.open)}</span></button>`).join("");
  return `<section class="hn" aria-label="Needs you now"><h2 class="hn-h">Needs you now</h2><div class="hn-row">${tiles}</div></section>`;
}

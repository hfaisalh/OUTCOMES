/**
 * chips.ts
 *
 * What it does: a row of filter chips, each with the number behind it (DECISIONS 404). The same look as the tabs of the Gifts page.
 * Who calls it: the Needs attention page and its donor card. Depends on: the escape helper. Pure.
 */

import { esc } from "./pages";

export interface Chip { id: string; label: string; count: number }

export function chipRow(attr: "data-attn-tab" | "data-donor-tab", label: string, chips: Chip[], on: string): string {
  return `<div class="tabs" role="group" aria-label="${esc(label)}">${chips.map((c) => `<button type="button" ${attr}="${esc(c.id)}" class="${c.id === on ? "on" : ""}" aria-pressed="${c.id === on ? "true" : "false"}">${esc(c.label)} <span class="cnt">${c.count}</span></button>`).join("")}</div>`;
}

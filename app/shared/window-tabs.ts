/**
 * window-tabs.ts
 *
 * What it does: the tab strip and the panels inside a pop-up window (the gift details and the beneficiary window, DECISIONS 354), built with the accessible tabs pattern: a tablist of buttons with role tab, a tabpanel for each, arrow keys to move between tabs.
 * Who calls it: the gift detail window (app/gifts/gift-detail.ts) and the beneficiary form (app/beneficiaries/register-form.ts) to draw; app/shared/window-tabs-events.ts to react to a click or an arrow key. Depends on: the escape helper only. Pure: strings in, HTML out.
 * Data flow: the window name, the thing it shows (its subject), the tabs and the chosen tab in; a strip, and attributes for each panel, out. A click only shows and hides panels in the page (window-tabs-events.ts), so what a person has typed in a form is never lost.
 *
 * Rules:
 * - Rule: every panel is drawn and the others are only hidden, so a form keeps what was typed when another tab is shown.
 * - Rule: the chosen tab belongs to the thing the window shows and lives only while that window is open. A window about another gift, or opened again, starts on its first tab.
 */

import { esc } from "./pages";

export interface WinTab { id: string; label: string; count?: number }

// --- Which tab is open ---
// Rule: a choice made for another subject, or one that is no longer a tab, falls back to the first tab.
export function winTabOf(chosen: { subject: string; tab: string } | undefined, subject: string, tabs: WinTab[]): string {
  return chosen && chosen.subject === subject && tabs.some((t) => t.id === chosen.tab) ? chosen.tab : (tabs[0]?.id ?? "");
}

// --- The strip ---
export function windowTabs(win: string, subject: string, tabs: WinTab[], current: string, label = "Sections of this window", cls = "pf-tabs win-tabs"): string {
  const btn = (t: WinTab): string => `<button type="button" role="tab" id="wt-${win}-${t.id}" aria-selected="${t.id === current}" aria-controls="wp-${win}-${t.id}" tabindex="${t.id === current ? 0 : -1}" class="${t.id === current ? "on" : ""}" data-wtab="${win}:${t.id}">${esc(t.label)}${t.count === undefined ? "" : ` <span class="muted" data-wcount="${win}:${t.id}">(${t.count})</span>`}</button>`;
  return `<nav class="${cls}" role="tablist" aria-label="${esc(label)}" data-wsubject="${esc(subject)}">${tabs.map(btn).join("")}</nav>`;
}

// --- A panel ---
export const winPanel = (win: string, id: string, current: string): string => `role="tabpanel" id="wp-${win}-${id}" aria-labelledby="wt-${win}-${id}"${id === current ? "" : " hidden"}`;

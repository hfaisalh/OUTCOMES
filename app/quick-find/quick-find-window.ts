/**
 * quick-find-window.ts
 *
 * What it does: draws the quick find (DECISIONS 539): a box to type in and the list of matching places under it.
 * Who calls it: app/quick-find/quick-find-events.ts. Depends on: find.ts, the menu icons and esc from app/shared/. Pure: places and typed words in, HTML out.
 * Data flow: Place[] + typed + the highlighted line -> HTML. Each line carries data-page, so a press opens the page the way the menu does.
 */

import { navIcon } from "../shared/nav-icons";
import { esc } from "../shared/pages";
import type { Place } from "./find";

// --- Icons ---
export const ICON_FIND = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

// --- The list of places ---
/** Rule: one line for each place: its icon, its name, and small beside it where it sits (its menu entry, or Settings). The highlighted line is the one Enter opens. */
export function placesHtml(found: Place[], active: number): string {
  if (!found.length) return '<p class="qf-none" role="status">No page has that name. Try another word, or clear the box to see every page.</p>';
  return found.map((p, n) => {
    const where = p.group && p.group !== p.label ? p.group : p.section === "Set up" ? "Settings" : "";
    return `<button type="button" role="option" id="qf-o-${n}" class="qf-line${n === active ? " on" : ""}" aria-selected="${n === active}" data-page="${esc(p.id)}" data-qf-line="${n}"><span class="ico">${navIcon(p.entry)}</span><span class="qf-name">${esc(p.label)}</span>${where ? `<span class="qf-where">${esc(where)}</span>` : ""}</button>`;
  }).join("");
}

// --- The whole window ---
/** The inside of the dialog. The list is drawn again as the person types; the box itself is kept, so the cursor never jumps. */
export function quickFindHtml(found: Place[]): string {
  return `<div class="qf-top"><span class="qf-glass">${ICON_FIND}</span><label class="sr-only" for="qf-in">Find a page</label><input id="qf-in" type="text" role="combobox" aria-expanded="true" aria-controls="qf-list" aria-autocomplete="list" aria-activedescendant="${found.length ? "qf-o-0" : ""}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Go to a page..."><button type="button" class="qf-close" data-qf="close" aria-label="Close">Esc</button></div>
    <div id="qf-list" class="qf-list" role="listbox" aria-label="Pages">${placesHtml(found, 0)}</div>
    <p class="qf-foot" aria-hidden="true"><span><kbd>&uarr;</kbd><kbd>&darr;</kbd> to move</span><span><kbd>Enter</kbd> to open</span></p>`;
}

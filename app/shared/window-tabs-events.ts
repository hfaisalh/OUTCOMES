/**
 * window-tabs-events.ts
 *
 * What it does: what happens when a person uses the tabs of a pop-up window (DECISIONS 354): a click or an arrow key shows one panel and hides the others, in the page, without drawing the window again, and remembers the choice for as long as the window is open.
 * Who calls it: loaded by app/main.ts, which registers the listeners once. Other files add what should happen when a panel is shown (the History asks the server then) with onTabShown. Depends on: the shared state.
 * Data flow: a click on a tab (data-wtab="window:tab") sets aria-selected, the roving tab stop and hidden on the panels of that window, stores state.winTabs[window] = { subject, tab }, and tells the listeners which panel is now visible.
 *
 * Rule: nothing is drawn again, so a form in another tab keeps what was typed (the beneficiary window).
 */

import { state } from "../state";

// What to do once a panel is shown. The History adds itself here, so it asks the server only when it is first opened.
export const onTabShown: ((panel: HTMLElement) => void)[] = [];

// Shows one tab of a window and hides the others of the same window.
export function showTab(tab: HTMLElement): void {
  const [win = "", id = ""] = (tab.dataset["wtab"] ?? "").split(":");
  const strip = tab.closest<HTMLElement>("[role=tablist]");
  const box = strip?.parentElement;
  if (!strip || !box) return;
  for (const b of strip.querySelectorAll<HTMLElement>("[data-wtab]")) {
    const on = b === tab;
    b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle("on", on);
    const panel = box.querySelector<HTMLElement>(`#${CSS.escape("wp-" + win + "-" + (b.dataset["wtab"] ?? "").split(":")[1])}`);
    if (panel) panel.hidden = !on;
  }
  state.winTabs[win] = { subject: strip.dataset["wsubject"] ?? "", tab: id };
  const shown = box.querySelector<HTMLElement>(`#${CSS.escape("wp-" + win + "-" + id)}`);
  if (shown) for (const f of onTabShown) f(shown);
}

// Forget the choice when its window closes, so the next one starts on its first tab.
export const forgetWindowTab = (win: string): void => { delete state.winTabs[win]; };

// Rule: the listeners are added only where there is a page, so the files that import this one can be tested without a browser.
const page = (globalThis as { document?: Document }).document;

page?.addEventListener("click", (e) => {
  const tab = (e.target as HTMLElement).closest?.("[data-wtab]") as HTMLElement | null;
  if (tab) showTab(tab);
});

// Rule: arrow keys, Home and End move between the tabs of a strip and open the one they land on.
page?.addEventListener("keydown", (e) => {
  const tab = (e.target as HTMLElement).closest?.("[role=tab][data-wtab]") as HTMLElement | null;
  if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  const all = [...(tab.closest("[role=tablist]")?.querySelectorAll<HTMLElement>("[role=tab]") ?? [])];
  const at = all.indexOf(tab);
  const next = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (at + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length;
  e.preventDefault();
  all[next]?.focus();
  if (all[next]) showTab(all[next]!);
});

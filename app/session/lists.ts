/**
 * lists.ts
 *
 * What it does: the Gifts list and the lists of Needs attention: which keys are shown now (for "tick all") and drawing every list again without touching the filter boxes.
 * Who calls it: app/events/change-events.ts, app/main.ts (through app/shell.ts).
 * Depends on: app/session/view.ts, app/gifts/gifts-page.ts and app/shared/pages.ts.
 */

import { giftListHtml, giftMetricsHtml, shownGiftKeys } from "../gifts/gifts-page";
import { filterWorkOrders, NO_CRITERIA } from "../../modules/01c-crm-connector/filter";
import { listHtml, listBase } from "../shared/pages";
import { state } from "../state";
import { view } from "./view";

// The keys a list is showing now (after its filter boxes), for "tick all".
export function listShownKeys(scope: string): string[] {
  const v = view();
  if (scope === "main") return shownGiftKeys(v);
  const c = scope === "main" ? state.criteria : state.scopeCriteria[scope] ?? NO_CRITERIA;
  return filterWorkOrders(listBase(v, scope), c).slice(0, 500).map((w) => w.key);
}

// Redraws every list (the ticked count is shown in each), leaving the filter boxes alone.
export function redrawLists(): void {
  for (const el of Array.from(document.querySelectorAll("[data-list]"))) el.innerHTML = (el as HTMLElement).dataset.list === "main-metrics" ? giftMetricsHtml(view()) : (el as HTMLElement).dataset.list === "main" ? giftListHtml(view()) : listHtml(view(), (el as HTMLElement).dataset.list as string);
}

/**
 * partner-history-tab.ts
 *
 * What it does: puts a History tab beside the details a partner already sees (DECISIONS 354): on a gift's details panel (Details and History) and in the window of a beneficiary it gave (Details and History). The tab strip and the panels are the shared ones of the staff windows (app/shared/window-tabs.ts), so they work the same: arrow keys, only hidden and never left out, and the choice kept while the panel is open.
 * Who calls it: the batch list (app/portal/partner-batches.ts) and the beneficiary list (app/portal/partner-beneficiaries.ts, for the form in partner-entry-form.ts); the session (partner-session.ts) forgets a tab when its panel closes. Depends on: the shared window tabs and the History card. Pure: it takes the screen state and returns HTML.
 * Data flow: the screen state (the history read so far, the tab chosen) and the thing in; HTML out. What is read, and when, is in partner-history-load.ts.
 */

import { windowTabs, winPanel, winTabOf, type WinTab } from "../shared/window-tabs";
import { partnerHistoryCard } from "./partner-history-card";
import type { PartnerUi } from "./partner-outcomes";

const TABS: WinTab[] = [{ id: "details", label: "Details" }, { id: "history", label: "History" }];

// The name of the tab strip of one thing: letters, digits and underscores only, since the shared tabs read "name:tab" from one attribute.
export const tabWindow = (kind: "gift" | "ben", id: string): string => `p${kind}-${id.replace(/[^A-Za-z0-9]+/g, "_")}`;

// A gift's details panel with its tabs.
export function giftTabs(ui: PartnerUi, key: string, detailsHtml: string): string {
  const win = tabWindow("gift", key), tab = winTabOf(ui.winTabs?.[win], key, TABS);
  return `<div class="pt-tabbed">${windowTabs(win, key, TABS, tab, "Sections of this gift")}<div ${winPanel(win, "details", tab)}>${detailsHtml}</div><div ${winPanel(win, "history", tab)}>${partnerHistoryCard(ui.history, "gift", key)}</div></div>`;
}

// The pieces the beneficiary window needs to have the two tabs: the strip, the attributes of the form (the Details panel) and the History panel.
export function beneficiaryTabs(ui: PartnerUi, id: string): { strip: string; formAttrs: string; historyPanel: string } {
  const win = tabWindow("ben", id), tab = winTabOf(ui.winTabs?.[win], id, TABS);
  return { strip: windowTabs(win, id, TABS, tab, "Sections of this beneficiary"), formAttrs: winPanel(win, "details", tab), historyPanel: `<div class="pf-body gw pe" ${winPanel(win, "history", tab)}>${partnerHistoryCard(ui.history, "beneficiary", id)}</div>` };
}

/**
 * partner-history-load.ts
 *
 * What it does: asks the server for the History of one of a partner's own gifts or beneficiaries (DECISIONS 354) when its tab is first shown, keeps the answer, and draws the card in place when it arrives, so nothing the partner is doing is redrawn.
 * Who calls it: loaded by app/main.ts (it listens for a tab being shown); app/draw/draw.ts calls ensureVisibleHistories after the portal is drawn; the session forgets what was read after any change (partner-session.ts). Depends on: the shared window tabs, the API call and the History card.
 * Data flow: a tab is shown (or the portal is drawn with a History tab open) -> a request for "kind:id" -> the events kept in the screen state -> the card is redrawn where it stands.
 *
 * Rules:
 * - Rule: a History is asked for once, when its tab is first shown. An answer that failed is asked for again the next time its tab is shown.
 * - Rule: after the partner changes anything (accepts, refuses, adds a beneficiary), what was read is out of date and is forgotten.
 */

import { partnerHistoryRead } from "../shared/api";
import { onTabShown } from "../shared/window-tabs-events";
import { partnerHistoryCard } from "./partner-history-card";
import { partnerUi } from "./partner-state";

type Kind = "gift" | "beneficiary";

// Draws the cards of this thing again, where they stand.
function refresh(at: string): void {
  const cut = at.indexOf(":");
  for (const el of document.querySelectorAll<HTMLElement>("[data-pt-history]")) if (el.dataset["ptHistory"] === at) el.outerHTML = partnerHistoryCard(partnerUi.history, at.slice(0, cut) as Kind, at.slice(cut + 1));
}

export function ensurePartnerHistory(at: string): void {
  const ui = partnerUi, cut = at.indexOf(":");
  ui.history ??= {};
  if (cut < 1 || (ui.history[at] && ui.history[at]!.state !== "error")) return;
  ui.history[at] = { state: "loading", events: [] };
  void partnerHistoryRead(at.slice(0, cut), at.slice(cut + 1))
    .then((r) => { ui.history![at] = { state: "ready", events: r.history.events }; })
    .catch(() => { ui.history![at] = { state: "error", events: [] }; })
    .then(() => refresh(at));
}

// A History that is on screen and on an open tab and has not been read is asked for. Called when a tab is shown, and after the portal is drawn.
export function ensureVisibleHistories(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-pt-history]")) if (!el.closest("[role=tabpanel][hidden]")) ensurePartnerHistory(el.dataset["ptHistory"] ?? "");
}

export const forgetPartnerHistory = (): void => { partnerUi.history = {}; };

onTabShown.push((panel) => ensureVisibleHistories(panel));

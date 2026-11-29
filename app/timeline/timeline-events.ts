/**
 * timeline-events.ts
 *
 * What it does: what happens when a person uses a history (DECISIONS 353): picking a stage to show, opening the beneficiary, outcome, partner or gift an event is about, and closing the outcome's history window.
 * Who calls it: loaded by app/main.ts, which registers the listeners once. Depends on: the state, the three windows that can hold a history (gift, beneficiary, outcome) and the partner window.
 * Data flow: a click or a key sets the state (the stage, the open window) and draws the windows that hold a history again.
 */

import { renderBenWindow } from "../beneficiaries/beneficiary-window";
import { renderGiftWindow } from "../windows/gift-window";
import { openPartnerWindow } from "../windows/partner-window-view";
import { state } from "../state";
import { onTabShown } from "../shared/window-tabs-events";
import { ensureVisible, refreshCards } from "./timeline-load";
import { renderTimelineWindow } from "./timeline-window";

// Rule (DECISIONS 354): a History on a tab asks the server when its tab is first shown, not when the window opens.
onTabShown.push(ensureVisible);

document.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const stage = t.closest?.("[data-tl-stage]") as HTMLElement | null;
  if (stage) { state.timelineUi.stage = stage.dataset["tlStage"] ?? ""; return refreshCards(); }
  const close = t.closest?.("[data-tl-close]") as HTMLElement | null;
  if (close && (close.dataset["tlClose"] !== "overlay" || t === close)) { state.timelineUi.window = { id: "" }; return renderTimelineWindow(); }
  const open = (t.closest?.("[data-tl-open]") as HTMLElement | null)?.dataset["tlOpen"] ?? "";
  const cut = open.indexOf(":");
  if (cut < 1) return;
  const kind = open.slice(0, cut), id = open.slice(cut + 1);
  if (kind === "outcome") { state.timelineUi.window = { id }; return renderTimelineWindow(); }
  if (kind === "beneficiary") { state.timelineUi.window = { id: "" }; renderTimelineWindow(); state.benWin = { open: true, id, kind: "person" }; return renderBenWindow(); }
  if (kind === "gift") { state.giftWin.key = id; state.giftWin.log = false; return renderGiftWindow(); }
  if (kind === "partner") return openPartnerWindow(id);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.timelineUi.window.id !== "") { state.timelineUi.window = { id: "" }; renderTimelineWindow(); }
});

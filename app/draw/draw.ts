/**
 * draw.ts
 *
 * What it does: draws the whole shell again from the state: the sign-in, password or console screens until a session is found, otherwise the app, then everything that sits outside the page (windows, the map, the flow chart width). Rule (DECISIONS 91): until a session is found, or the demo is chosen, only the sign-in screen is shown.
 * Who calls it: almost everything: every change ends in draw(). Depends on app/draw/shell-html.ts, app/draw/page-body.ts and the window files.
 * Depends on: app/state.ts, app/session/ and app/windows/.
 */

import { funderHomeHtml } from "../funder/funder-home";
import { enhanceTables } from "../shared/table-tools"; import { toastFor } from "../shared/toast";
import { placePopover } from "../shared/list-events";
import { flowChartOf } from "../setup/workflows-page";
import { checkingHtml, signinHtml } from "../signin-page";
import { partnerHomeHtml } from "../portal/partner-home";
import { ensureVisibleHistories } from "../portal/partner-history-load";
import { partnerUi } from "../portal/partner-session";
import { mountAreasMap } from "../dashboard/areas-map";
import { passwordHtml } from "../users/password-screen";
import { pwUi } from "../users/users-events";
import { landingPage, menuEntries, visibleMenu } from "../menu";
import { reducedMotion } from "../shared/windows";
import { renderPrgWindow } from "../allocation/progress-window-session";
import { state, keepPageInAddress } from "../state";
import { featureOn, permissions } from "../session/live";
import { canSeeCosts } from "../../modules/30-privileges/costs";
import { view } from "../session/view";
import { buildLabel } from "./build-label";
import { platformShellHtml } from "./platform-shell";
import { pageBody } from "./page-body";
import { appShellHtml } from "./shell-html";
import { showCurrentInMenu } from "./menu-scroll";
import { renderArrivalWindow } from "../proposals/arrival-window-session";
import { renderGovWindow } from "../governance/governance-window-session";
import { renderOrgWindow } from "../platform/org-window-session";
import { renderCnfWindow } from "../windows/cnf-window";
import { renderOutcomeWindow } from "../windows/outcome-window-events";
import { renderGiftWindow } from "../windows/gift-window";
import { renderPartnerWindow } from "../windows/partner-window-view";
import { fitLists } from "../shared/list-height";
import { syncPrefs } from "../shared/person-prefs";
import { fitColumns } from "../shared/col-resize";

// --- Keeping the focus and the motion between draws ---
let lastFocusedPage = ""; // the page focus was last moved to, so a redraw of the same page does not steal focus
let lastListSig = "";

// --- The flow chart width ---
// The flow chart is drawn in real pixels, so it uses the width its card really has (DECISIONS 349). After a draw, and when the window or the menu changes the card's width, it is drawn again to that width.
export function fitFlow(): void {
  const wrap = document.querySelector?.(".wf-flowwrap") as HTMLElement | null;
  if (!wrap) return;
  const w = Math.floor(wrap.clientWidth);
  if (w > 0 && Math.abs(w - (state.flowWidth ?? 0)) > 6) { state.flowWidth = w; wrap.innerHTML = flowChartOf(view()); }
}
(globalThis as { addEventListener?: (t: string, h: () => void) => void }).addEventListener?.("resize", () => fitFlow());

// --- Draw ---
export function draw(): void {
  // Rule (DECISIONS 457): a person whose role does not show partner costs has the rate fields of the partner form hidden (theme.css, .no-costs). The server does not send the figures and keeps the saved ones.
  (globalThis as { document?: Document }).document?.body?.classList?.toggle("no-costs", state.live() && !canSeeCosts(permissions()));
  // Rule (DECISIONS 91): until a session is found, or the demo is chosen, only the sign-in screen is shown.
  if (state.gate === "password" && state.me) {
    (document.getElementById("shell") as HTMLElement).innerHTML = passwordHtml(state.me.name, state.me.mustChange === true, pwUi.error);
    return;
  }
  if (state.gate === "platform" && state.me) {
    (document.getElementById("shell") as HTMLElement).innerHTML = platformShellHtml(state.me);
    document.title = "Platform settings \u00B7 AMAL Platform";
    renderOrgWindow(); // one organisation's window sits outside the page (DECISIONS 511)
    return;
  }
  if (state.gate !== "app") {
    const html = state.gate === "checking" ? checkingHtml() : state.gate === "partner" && state.partnerSlice && state.me ? partnerHomeHtml(state.partnerSlice, state.me.name, buildLabel(), partnerUi, state.me.canReturn === true)
      : state.gate === "funder" && state.funderScreen && state.me ? funderHomeHtml(state.funderScreen, state.me.name, buildLabel(), state.me.canReturn === true) // a funder's own screen (DECISIONS 417)
      : signinHtml(state.ownerNote, buildLabel());
    (document.getElementById("shell") as HTMLElement).innerHTML = html;
    if (state.gate === "partner") ensureVisibleHistories(); // a History on an open tab is read once (DECISIONS 354)
    return;
  }
  // Rule (DECISIONS 458): the older outcome records tab is shown only where such records exist. A new organisation has none, so it never sees a tab marked "older".
  const menu = visibleMenu(permissions(), featureOn).filter((m) => m.id !== "outcome-list" || state.outcomes.length > 0 || state.page === "outcome-list");
  // Rule: if the current page is not allowed for this role, go to the first allowed page.
  if (!menu.some((m) => m.id === state.page)) state.page = landingPage(permissions(), featureOn) ?? state.page;
  keepPageInAddress(state.page);
  const v = view();
  const body = pageBody(v, menu.length);
  (document.getElementById("shell") as HTMLElement).innerHTML = appShellHtml(body);
  showCurrentInMenu(); // on a phone the menu is one sideways row: keep the current page's entry in view (DECISIONS 542)
  const entries = menuEntries(permissions(), featureOn);
  // Moving between pages (DECISIONS 297): the tab says where the person is, and focus goes to the page so a screen reader starts at its title and a keyboard user is not left in the menu.
  const here = entries.flatMap((e) => e.pages).find((p) => p.id === state.page);
  document.title = here ? `${here.label} \u00B7 AMAL Platform` : "AMAL Platform";
  if (lastFocusedPage !== state.page) {
    if (lastFocusedPage !== "") (document.getElementById("main") as HTMLElement | null)?.focus({ preventScroll: true });
    lastFocusedPage = state.page;
  }
  void mountAreasMap(); // the real map on the Dashboard card, when it is on the page (DECISIONS 279)
  // Motion (DECISIONS 220): the visual indicators (bars, meters, pies, tile figures) draw in, and the first rows of the Gifts list ease in, when the list itself changes (page, tab, tile, column filter or sort), not on every redraw or keystroke.
  const sig = `${state.page}|${state.filter}|${JSON.stringify(state.giftColFilters)}|${JSON.stringify(state.giftSort ?? "")}`;
  if (sig !== lastListSig) { lastListSig = sig; if (!reducedMotion()) { document.querySelector?.(".giftlist")?.classList.add("rows-in"); document.querySelector?.("main.content")?.classList.add("fx"); } }
  // The partner window sits outside the page, so it is drawn again from the new state, except on the profile tab, and on the Agreements tab while its form is open, which keep what is being typed (DECISIONS 343).
  if (state.partnerWin.open && state.partnerWin.tab !== "profile" && !(state.partnerWin.tab === "agreements" && state.agrEdit !== "")) renderPartnerWindow();
  syncPrefs(state.me, state.tt); // each person's lists open the way they left them (DECISIONS 494)
  enhanceTables(document.querySelector?.("main.content") as ParentNode, state.tt, state.page);
  fitColumns(state.page);
  fitLists(); // a long list scrolls inside its frame, so its headings stay in view (DECISIONS 493)
  placePopover();
  renderGiftWindow();
  renderCnfWindow();
  renderGovWindow(); // a due diligence file, a mandate or a call (DECISIONS 515)
  renderArrivalWindow(); // one waiting funder payment (DECISIONS 513)
  renderOutcomeWindow();
  renderPrgWindow();
  fitFlow();
  toastFor(state.message); // a short message at the bottom, so it is seen wherever the person is on the page (DECISIONS 364)
}

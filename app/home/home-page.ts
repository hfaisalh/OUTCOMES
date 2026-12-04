/**
 * home-page.ts
 *
 * What it does: the Home page (DECISIONS 328): the front doors of OUTCOMES. A person chooses what they came to do: set up, do the work of today, or see how it is going. All three doors are built (DECISIONS 359). Choosing a door opens it below. With no door open, a row shows what needs a person now (DECISIONS 479).
 * Who calls it: app/main.ts. Depends on: the setup guide and steps in this folder, esc and View from app/shared/pages.ts. Pure: it takes the View and which door and step are open, and returns HTML.
 * Data flow: a door button sets the open door (app/home/home-events.ts); the progress on the Set up door comes from the data on every draw.
 * UX: three cards in a row with a name, a promise in one line and one action; the recommended door says Start here until setup is done; the doors not built yet are shown but disabled and say so in words.
 */

import { esc, type View } from "../shared/pages";
import { waitingNoteHtml } from "../communications/communications-waiting";
import { dashboardData } from "../dashboard/dashboard-data";
import { guideHtml } from "./guide-view";
import { healthGuide } from "./health-guide";
import { setupGuideHtml } from "./setup-guide";
import { todayGuide } from "./today-guide";
import { todayStripHtml } from "./today-strip";
import { guideSteps } from "./setup-steps";

export interface HomeUi { door: string; step: string }
export const noHomeUi = (): HomeUi => ({ door: "", step: "" });

const ICONS: Record<string, string> = {
  setup: '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  today: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  health: '<path d="M4 19V9M10 19V5M16 19v-7M21 19H3"/>',
};
const door = (id: string, title: string, promise: string, action: string, opts: { on: boolean; badge?: string; progress?: string; open: boolean }): string =>
  `<${opts.on ? "button type=\"button\"" : "div"} class="dr${opts.open ? " open" : ""}${opts.on ? "" : " off"}"${opts.on ? ` data-door="${id}" aria-expanded="${opts.open}" aria-controls="home-${id}"` : ""}>
    <span class="dr-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[id] ?? ""}</svg></span>
    <span class="dr-t">${esc(title)}${opts.badge ? ` <span class="pill ${opts.badge === "Start here" ? "ready" : ""}">${esc(opts.badge)}</span>` : ""}</span>
    <span class="dr-p">${esc(promise)}</span>${opts.progress ? `<span class="dr-prog">${esc(opts.progress)}</span>` : ""}
    <span class="dr-a">${esc(action)}</span></${opts.on ? "button" : "div"}>`;

export function homePage(v: View, ui: HomeUi): string {
  const steps = guideSteps(v);
  const done = steps.filter((s) => s.done).length;
  const complete = done === steps.length;
  // Rule (DECISIONS 359): the Dashboard's counts are worked out once for the two doors that read them, and only for a person who may see the Dashboard.
  const may = v.canDashboard !== false;
  const d = may ? dashboardData(v) : null;
  const today = d ? todayGuide(v, d) : null, health = d ? healthGuide(v, d) : null;
  const open = ui.door;
  return `<h1>Home</h1>
    <p class="sub">Choose where you want to start. Each door takes you through what you came to do, one step at a time.</p>
    ${v.message ? `<div class="note" role="status">${esc(v.message)}</div>` : ""}
    ${waitingNoteHtml(v)}
    <div class="doors">
      ${door("setup", "Set up", "New here? Start with this. It takes you from an empty organisation to your first gift, one step at a time, and explains each word as it comes.", open === "setup" ? "Close" : complete ? "Review the setup" : "Open the guide", { on: true, open: open === "setup", badge: complete ? "Done" : "Start here", progress: `${done} of ${steps.length} steps done` })}
      ${today ? door("today", "Work today", "See what needs a person today: late answers, work to review, gifts to assign.", open === "today" ? "Close" : "Open today's list", { on: true, open: open === "today", progress: today.summary(0, 0) }) : ""}
      ${health ? door("health", "See how it is going", "Is delivery improving? Scores, what is late, quality and trends, explained.", open === "health" ? "Close" : "Open the guide", { on: true, open: open === "health", progress: health.summary(0, 0) }) : ""}
    </div>
    ${!open && today ? todayStripHtml(today.steps) : ""}
    ${open === "setup" ? setupGuideHtml(v, ui.step) : ""}${open === "today" && today ? guideHtml(today, ui.step) : ""}${open === "health" && health ? guideHtml(health, ui.step) : ""}`;
}

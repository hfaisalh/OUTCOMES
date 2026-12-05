/**
 * setup-guide.ts
 *
 * What it does: the setup guide (DECISIONS 328, 359, 451), the first door on the Home page: the steps from an empty organisation to gifts reaching beneficiaries and donors hearing back, drawn as a wizard.
 * It opens with a short picture of how OUTCOMES works, for a person who has never seen it.
 * Who calls it: app/home/home-page.ts. Depends on: setup-steps.ts for the steps and guide-view.ts for the drawing. Pure: the View and the step shown in, HTML out.
 * Data flow: each step's done mark comes from the data on every draw; the step shown is kept in the screen state (app/home/home-events.ts).
 */

import type { View } from "../shared/pages";
import { guideHtml, type Guide } from "./guide-view";
import { guideSteps } from "./setup-steps";

// --- How it works, in five boxes ---
// Rule (DECISIONS 451): the journey of a gift is shown before the first step, in plain words, so each step that follows has somewhere to belong.
const JOURNEY: [string, string][] = [
  ["A donor gives", "for something that must be delivered"],
  ["A workflow", "says how it is delivered"],
  ["A partner", "does the work"],
  ["A beneficiary or an outcome", "receives it"],
  ["The donor hears back", "with a report"],
];
export const SETUP_INTRO = `<div class="sg-intro"><p><b>New to Amal Platform?</b> This is what it does with every gift:</p>
  <ol class="sg-flow" aria-label="How Amal Platform works">${JOURNEY.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join("")}</ol>
  <p class="muted">The steps below set up each part, in order. Each takes a few minutes. You can stop at any time and come back: a step is ticked when its work is really there. A step you do not need can be left. Some steps appear only when their feature is switched on, on <a data-page="settings">Organisation</a>.</p></div>`;

export const setupGuide = (v: View): Guide => ({
  id: "setup", title: "Set up Amal Platform", lead: "", steps: guideSteps(v), doneWord: "Done", openWord: "Not done yet", intro: SETUP_INTRO,
  summary: (d, t) => `${d} of ${t} steps done`, finished: "Everything is set up. Your Dashboard shows how it is going.",
});
export const setupGuideHtml = (v: View, stepId: string): string => guideHtml(setupGuide(v), stepId);

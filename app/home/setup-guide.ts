/**
 * setup-guide.ts
 *
 * What it does: the setup guide (DECISIONS 328, 359), the first door on the Home page: the steps from an empty organisation to gifts reaching beneficiaries and donors hearing back, drawn as a wizard.
 * Who calls it: app/home/home-page.ts. Depends on: setup-steps.ts for the steps and guide-view.ts for the drawing. Pure: the View and the step shown in, HTML out.
 * Data flow: each step's done mark comes from the data on every draw; the step shown is kept in the screen state (app/home/home-events.ts).
 */

import type { View } from "../shared/pages";
import { guideHtml, type Guide } from "./guide-view";
import { guideSteps } from "./setup-steps";

export const setupGuide = (v: View): Guide => ({
  id: "setup", title: "Set up OUTCOMES", lead: "", steps: guideSteps(v), doneWord: "Done", openWord: "Not done yet",
  summary: (d, t) => `${d} of ${t} steps done`, finished: "Everything is set up. Your Dashboard shows how it is going.",
});
export const setupGuideHtml = (v: View, stepId: string): string => guideHtml(setupGuide(v), stepId);

/**
 * outcome-change.ts
 *
 * What it does: one change to the outcomes. Signed in: the server does it and answers with the new state. Demo: the same pure rules run in the browser. Keeps the last error, so a pop-up can show it where the person is looking.
 * Who calls it: the event files, the windows, the shell (through app/shell.ts) and the automatic work.
 * Depends on: app/outcomes/live-reply.ts, app/outcomes/demo-change.ts, app/draw/draw.ts and app/shared/api.ts.
 */

import { changeOutcomes } from "../shared/api";
import { state } from "../state";
import { applyLiveReply } from "./live-reply";
import { demoChange, demoAutoRun } from "./demo-change";
import { draw } from "../draw/draw";

// --- The last error ---
// The last error from outcomeChange, so a pop-up can show it where the person is looking. Empty when the change worked.
let lastErrorText = "";
export const lastError = (): string => lastErrorText;
export const setLastError = (text: string): void => { lastErrorText = text; };

// --- One change ---
// Live: the server does it and answers with the new state. Demo: the same pure functions run here.
export async function outcomeChange(body: Record<string, unknown>): Promise<void> {
  setLastError("");
  try {
    if (state.live()) applyLiveReply(await changeOutcomes(body), body);
    else {
      if (body["action"] === "auto-run") await demoAutoRun(); // the only demo request that waits
      demoChange(body);
    }
  } catch (e) {
    state.message = e instanceof Error ? e.message : "That did not work.";
    setLastError(state.message);
  }
  draw();
}

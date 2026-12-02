/**
 * after-save.ts
 *
 * What it does: holds, for a moment, what the Super partner popup asked for on a NEW partner (DECISIONS 445), so the partner is saved first and made a super partner straight after. It also sends that request once the partner has its id.
 * Who calls it: app/super/super-events.ts leaves the plan and presses Save; app/windows/partner-window-events.ts takes it when the save has worked (or drops it when it has not).
 * Depends on: the server call for super partner links (app/shared/api.ts), reloading everything (app/session/live.ts), the app state and the shell's draw.
 * Data flow: the popup's fields in as a request body without a partner id; after the save, the same body with the new partner's id goes to the server, and everything is read again so the switch is drawn orange or green.
 *
 * Rule: the plan is kept only between the click and the answer to the save, and is dropped either way, so a typed temporary password is never held longer than that.
 */

import { superOrgAction } from "../shared/api";
import { reloadLive } from "../session/live";
import { shell } from "../shell";
import { state } from "../state";

let plan: Record<string, unknown> | null = null;

export const leaveSuperPlan = (body: Record<string, unknown>): void => { plan = body; };
export const dropSuperPlan = (): void => { plan = null; };

// The partner was saved: make it a super partner as the popup asked. A refusal is said in the window, where the switch is still off to try again.
export async function runSuperPlan(partnerId: string): Promise<void> {
  const body = plan;
  plan = null;
  if (!body) return;
  try { state.message = (await superOrgAction({ ...body, partnerId })).message ?? "Done."; await reloadLive(); }
  catch (e) { state.message = `The partner was saved, but it is not a super partner yet: ${e instanceof Error ? e.message : "that did not work."} Switch Super partner on to try again.`; }
  shell.draw();
}

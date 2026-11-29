/**
 * communications-waiting.ts
 *
 * What it does: the line on Home that tells a person how many messages are waiting to be sent (DECISIONS 353), with a button to the Communications tab in Settings. Nothing is shown when none are waiting, when the outbox is switched off, or when the person was not given the outbox (only staff who may change settings are).
 * Who calls it: app/home/home-page.ts. Depends on: waitingCount (modules/23-outbox/waiting.ts), the View and esc from app/shared/pages.ts. Pure: the View in, HTML out.
 * Data flow: the outbox and today's date in; one short block of HTML (or nothing) out. The button carries data-page, which the page links already handle.
 */

import { waitingCount } from "../../modules/23-outbox/waiting";
import { esc, type View } from "../shared/pages";

export function waitingNoteHtml(v: View): string {
  if (v.features?.["outbox"] === false) return "";
  const n = waitingCount(v.outbox, v.today ?? new Date().toISOString().slice(0, 10));
  if (n === 0) return "";
  return `<div class="note" role="status">${esc(`${n} message${n === 1 ? " is" : "s are"} waiting to be sent to donors.`)} <button class="primary" data-page="communications">Open Communications</button></div>`;
}

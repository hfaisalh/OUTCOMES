/**
 * partner-block.ts
 *
 * What it does: the Super partner block on a partner's profile (DECISIONS 437). For an ordinary partner it offers the two ways to make it a super partner: give it its own organisation, or ask an organisation it already has, by its short code. For one that was asked it says who is waiting. For a super partner it names its organisation.
 * Who calls it: app/partners/partner-window.ts, under the partner's name. Depends on: the organisation's super partner links as the server sent them (View.superLinks) and esc. Pure: the links and the partner in, HTML out.
 * Data flow: the buttons are handled in app/super/super-events.ts, which asks the server and reads everything again.
 *
 * UX: the state is said in words; the main way (its own organisation) is one button; the other needs only the code the partner gives; nothing here can be undone by the organisation, so each button says what it does.
 */

import type { View } from "../shared/pages";
import { esc } from "../shared/pages";

export function superBlock(links: View["superLinks"], partnerId: string, hasAdmin: boolean): string {
  const mine = (links?.partners ?? []).find((p) => p.partnerId === partnerId);
  if (mine && !mine.pending) return `<div class="sup-block"><span class="pill blue">Super partner</span> Runs its own organisation, <b>${esc(mine.name)}</b>. For each batch it chooses to deliver the work itself or to delegate it to its own partners.</div>`;
  if (mine) return `<div class="sup-block"><span class="pill unrouted">Asked</span> <b>${esc(mine.name)}</b> has been asked to be this partner's own organisation. It is a super partner once its administrator accepts.</div>`;
  return `<details class="sup-block"><summary>Make this partner a super partner</summary>
    <p class="muted">A super partner runs its own organisation on OUTCOMES. For each batch it chooses to deliver the work itself, as now, or to delegate it to its own partners there. It never sees your donors.</p>
    <div class="actions"><button type="button" data-sup-org="make" data-partner="${esc(partnerId)}"${hasAdmin ? "" : ' disabled title="Add this partner\'s administrator on Users first"'}>Give it its own organisation</button></div>
    ${hasAdmin ? "" : '<p class="muted">Add this partner\'s administrator on Users first, so there is someone to run its organisation.</p>'}
    <div class="sup-ask"><label class="wf-field"><span>It already has an organisation: its short code</span><input id="sup-code-${esc(partnerId)}" autocomplete="off" placeholder="given by the partner's administrator"></label><button type="button" data-sup-org="request" data-partner="${esc(partnerId)}">Ask it to accept</button></div></details>`;
}

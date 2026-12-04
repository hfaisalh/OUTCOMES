/**
 * remove-block.ts
 *
 * What it does: the "Remove this record" block shared by the staff's beneficiary window and the partner's beneficiary form (DECISIONS 508): why it is being removed, a note, and the button. Or, for the side that did not enter the record, one line saying who can remove it.
 * Who calls it: app/beneficiaries/register-form.ts and app/portal/partner-entry-form.ts. Depends on: the reasons in modules/07-beneficiaries/kept.ts and esc. Pure: data in, HTML out.
 * UX: folded away until wanted; says plainly that removing hides the record and keeps it; the reason is a list so it is never left vague; errors are said inside the block.
 */

import { REMOVE_REASONS } from "../../modules/07-beneficiaries/kept";
import { esc } from "../shared/pages";

export interface RemoveBlock {
  prefix: string; // "rg" for staff, "pe" for a partner: the ids are <prefix>-rm-reason, <prefix>-rm-note, <prefix>-rm-error
  name: string;
  button: string; // the data attribute of the button, for example `data-bn="remove"`
  refused?: string; // why this side cannot remove the record. With it, only this line is shown
}

export function removeBlockHtml(o: RemoveBlock): string {
  if (o.refused) return `<p class="muted rm-refused">${esc(o.refused)}</p>`;
  return `<details class="rg-danger rm-block"><summary>Remove this record</summary>
      <p class="muted">${esc(o.name)} leaves every list and can no longer be enrolled or supported. The record and its history are not deleted: they are kept, and can be opened later by a person allowed to, with a reason. End any enrolment first.</p>
      <div class="rm-row"><label>Why<select id="${o.prefix}-rm-reason"><option value="">Choose a reason</option>${REMOVE_REASONS.map((r) => `<option value="${r.id}">${esc(r.label)}</option>`).join("")}</select></label>
        <label class="rm-note">Note <span class="muted">(needed for another reason)</span><input id="${o.prefix}-rm-note" maxlength="300" autocomplete="off"></label>
        <button type="button" class="danger" ${o.button}>Remove</button></div>
      <p class="pf-error" id="${o.prefix}-rm-error" role="alert"></p></details>`;
}

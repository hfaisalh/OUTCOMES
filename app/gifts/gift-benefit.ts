/**
 * gift-benefit.ts
 *
 * What it does: the "Benefit for this gift" box of the gift window (DECISIONS 384), shown for a gift with no workflow, a custom amount, or one already given a benefit.
 * Who calls it: app/gifts/gift-detail.ts. Depends on: modules/04b-commitments/chosen-benefit.ts. Pure: values in, HTML out.
 * Data flow: the work orders and the gift's first payment in; the box out. Clicks are handled in app/events/gift-benefit-events.ts.
 */

import { benefitChoices, canChoose, giftOf } from "../../modules/04b-commitments/chosen-benefit";
import type { WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import { esc } from "../shared/pages";

export function giftBenefitHtml(orders: WorkOrder[], key: string): string {
  const gift = giftOf(orders, key);
  if (!canChoose(gift)) return "";
  const w = gift[0]!;
  const choices = benefitChoices(orders);
  const chosen = w.crmItem !== undefined;
  return `<div class="suggest-box"><b>Benefit for this gift.</b> ${chosen ? `Given under <b>${esc(w.crmItem!.name)}</b> in the CRM, and follows <b>${esc(w.itemName)}</b> here.` : "The CRM item does not say what is owed. Choose the benefit this gift pays for."} It applies to this gift only${w.subscriptionId !== "" ? ", and all payments of its plan" : ""}.
    ${choices.length === 0 ? `<div class="muted">No benefit is set up with a workflow yet.</div>` : `<div class="actions"><label class="sr-only" for="gb-item">Benefit</label><select id="gb-item"><option value="">Choose a benefit</option>${choices.map((c) => `<option value="${esc(c.itemId)}"${chosen && c.itemId === w.itemId ? " selected" : ""}>${esc(c.itemName)}</option>`).join("")}</select>
      <label class="sr-only" for="gb-units">Units</label><select id="gb-units">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => `<option value="${n}"${n === (w.partsFixed ?? 1) ? " selected" : ""}>${n} unit${n === 1 ? "" : "s"}</option>`).join("")}</select>
      <button class="primary" type="button" data-gb="save" data-key="${esc(w.key)}">Save</button>${chosen ? `<button type="button" data-gb="clear" data-key="${esc(w.key)}">Back to the CRM item</button>` : ""}</div>`}</div>`;
}

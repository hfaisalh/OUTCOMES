/**
 * incoming-card.ts
 *
 * What it does: the "Sent to you" card at the top of Gifts in a super partner's organisation (DECISIONS 436): each batch the organisation that funds it has sent, with the gifts still waiting for an answer, and buttons to delegate the batch to its own partners or say it cannot be taken. It also shows a request from an organisation that asks to fund this one as its super partner (DECISIONS 437).
 * Who calls it: app/draw/page-body.ts, above the Gifts page. Depends on: the incoming batches (modules/31-super-partners/handover.ts) and esc. Pure: the batches in, HTML out; nothing when nothing is waiting.
 * Data flow: the buttons are handled in app/super/super-events.ts, which sends `sup-accept` or `sup-refuse` and reads everything again, so the new gifts show in the list below.
 *
 * UX: one main action a batch (Accept); refusing asks for the reason in the card, never a browser prompt; a gift shows what is needed to deliver it (item, units, tribute, project) and never a donor; counts are said in words.
 */

import type { IncomingBatch } from "../../modules/31-super-partners/handover";
import { esc } from "../shared/pages";

export function incomingCard(batches: IncomingBatch[], note: string, requests: { id: string; from: string }[] = []): string {
  // Rule (DECISIONS 437): another organisation can ask this one to be its super partner. Its administrator accepts or declines here.
  const asks = requests.map((r) => `<div class="sup-batch"><div class="pf-head"><h3>${esc(r.from)} asks to fund you as its super partner</h3><div class="actions"><button type="button" class="primary" data-sup="link-accept" data-id="${esc(r.id)}">Accept</button><button type="button" data-sup="link-decline" data-id="${esc(r.id)}">Decline</button></div></div><p class="muted">Accepting adds ${esc(r.from)} as a funder here. Gifts it assigns to you can then be delegated to your own partners. You never see its donors.</p></div>`).join("");
  const waiting = batches.map((b) => ({ ...b, gifts: b.gifts.filter((g) => g.state === "waiting") })).filter((b) => b.gifts.length > 0);
  const said = note ? `<div class="note" role="status">${esc(note)}</div>` : "";
  if (waiting.length === 0 && asks === "") return said;
  const one = (b: (typeof waiting)[number]): string => {
    const id = `${esc(b.link)}-${b.batch}`;
    const rows = b.gifts.map((g) => `<tr><td><b>${esc(g.itemName)}</b></td><td class="num">${g.units}</td><td>${g.recurring ? `Recurring, ${g.payments} payment${g.payments === 1 ? "" : "s"} so far` : "One payment"}</td><td>${g.tribute ? esc(g.tribute) : '<span class="muted">None</span>'}</td><td>${g.projectName ? esc(g.projectName) : '<span class="muted">Where needed most</span>'}</td></tr>`).join("");
    return `<div class="sup-batch"><div class="pf-head"><h3>Batch ${b.batch} from ${esc(b.from)} <span class="muted">${b.gifts.length} gift${b.gifts.length === 1 ? "" : "s"} waiting</span></h3>
        <div class="actions"><button type="button" class="primary" data-sup="accept" data-sup-link="${esc(b.link)}" data-batch="${b.batch}">Delegate ${b.gifts.length === 1 ? "it" : `all ${b.gifts.length}`}</button><button type="button" data-sup="refuse-open" data-for="${id}">Cannot take them</button></div></div>
      <div class="tablewrap"><table class="ptable"><thead><tr><th>Benefit</th><th class="num">Units</th><th>Paid</th><th>Tribute</th><th>Project chosen</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="sup-refuse" id="sup-refuse-${id}" hidden><label class="wf-field"><span>Why you cannot take them, so ${esc(b.from)} can choose someone else</span><input id="sup-reason-${id}" autocomplete="off"></label>
        <div class="actions"><button type="button" data-sup="refuse" data-sup-link="${esc(b.link)}" data-batch="${b.batch}" data-for="${id}">Tell ${esc(b.from)}</button><button type="button" data-sup="refuse-cancel" data-for="${id}">Cancel</button></div></div></div>`;
  };
  return `${said}<section class="card sup-in" aria-labelledby="sup-h"><h2 id="sup-h">Sent to you</h2>
    <p class="muted">Gifts another organisation asks you to deliver. <b>Delegate</b> adds them to your Gifts below, for you to assign to your own partners. To deliver a batch yourselves, accept it in your partner view. You never see their donors.</p>${asks}${waiting.map(one).join("")}</section>`;
}

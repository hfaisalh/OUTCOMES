/**
 * partner-agreements.ts
 *
 * What it does: the "Your agreements" card on the partner's own screen (DECISIONS 343): the agreements MWF has sent, newest first, each with its dates, status and the rate for every benefit. An agreement waiting for the partner has Approve and Decline buttons. It becomes active only when both MWF and the partner have approved it.
 * Who calls it: app/portal/partner-home.ts. The buttons are handled in app/portal/partner-agreement-session.ts. Depends on: modules/19-agreements/agreements.ts (the status words) and the partner slice type. Pure: it takes the slice and returns HTML.
 * Data flow: the slice carries only this partner's own agreements, never a draft. Approve and Decline go to the server as agr-approve and agr-decline, and the fresh slice comes back.
 */

import { STATUS_LABEL, statusOf } from "../../modules/19-agreements/agreements";
import type { PartnerSlice } from "../../modules/13-partner-portal/scope";
import { shortDate } from "../shared/dates";
import { esc, type PartnerUi } from "./partner-outcomes";

const money = (n: number): string => n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PILL: Record<string, string> = { active: "ready", "awaiting-partner": "unrouted", scheduled: "blue", ended: "muted", declined: "review", draft: "muted" };

export function agreementsCardHtml(slice: PartnerSlice, ui: PartnerUi, today: string): string {
  const list = slice.agreements ?? [];
  if (list.length === 0) return "";
  const name = (id: string): string => slice.itemNames?.[id] ?? id;
  const cards = list.map((a) => {
    const st = statusOf(a, today);
    const rows = a.rates.map((r) => `<tr><td>${esc(name(r.itemId))}</td><td class="num">${esc(r.currency)} ${money(r.rate)}</td><td>${r.inclusive ? "All inclusive" : "Extra costs may be added"}</td><td>${esc(r.note ?? "")}</td></tr>`).join("");
    const waiting = st === "awaiting-partner";
    const declining = ui.agrDeclining === a.id;
    const actions = waiting
      ? declining
        ? `<div class="ag-decline"><label class="pf-field wide"><span>Why do you decline?</span><textarea id="pt-agr-reason" rows="2" aria-label="Why you decline"></textarea></label><button type="button" class="primary" data-action="pt-agr-decline-send" data-id="${esc(a.id)}">Send my reason</button> <button type="button" data-action="pt-agr-decline-cancel">Cancel</button></div>`
        : `<div class="actions"><button type="button" class="primary" data-action="pt-agr-approve" data-id="${esc(a.id)}">Approve this agreement</button> <button type="button" data-action="pt-agr-decline" data-id="${esc(a.id)}">Decline</button></div>`
      : "";
    const when = `${shortDate(a.from)} to ${a.to ? shortDate(a.to) : "open"}`;
    return `<article class="ag-card"><div class="ag-head"><b>${esc(a.id)}</b> <span class="muted">${esc(when)}</span> <span class="pill ${PILL[st] ?? ""}">${esc(STATUS_LABEL[st])}</span>${a.carriedOver ? ' <span class="muted">Carried over from your profile</span>' : ""}</div>
      ${a.declined ? `<p class="muted">You declined: ${esc(a.declined.reason)}</p>` : ""}${a.note ? `<p class="muted">${esc(a.note)}</p>` : ""}
      <div class="tablewrap"><table><thead><tr><th>Benefit</th><th class="num">Rate per unit</th><th>Includes</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div>${actions}</article>`;
  }).join("");
  return `<section class="card" aria-label="Your agreements"><h2>Your agreements</h2>
    <p class="muted">The rate agreed with the organisation for each benefit you deliver. An agreement is active when both you and the organisation have approved it, and each gift keeps the agreement it was assigned under. A new price is a new agreement.</p>
    ${cards}</section>`;
}

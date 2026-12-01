/**
 * funder-gifts.ts
 *
 * What it does: the "Beneficiaries and outcomes" card of a funder's screen (DECISIONS 417): each beneficiary or outcome its proposals pay for, told as a donor's report tells it (the benefit, the first name or the outcome's reference, where it stands, the steps done and due), grouped by proposal.
 * Who calls it: funder-home.ts. Depends on: the funder slice and esc. Pure: data in, HTML out.
 *
 * Rule: nothing here names a partner, and nothing about a person beyond a first name.
 */

import type { FunderScreen } from "../shared/api";
import { shortDate } from "../shared/dates";
import { esc } from "../portal/partner-outcomes";

const TONE: Record<string, string> = { Complete: "done", "Supported now": "ready", "In progress": "blue", "Being arranged": "unrouted" };

export function giftsCardHtml(s: FunderScreen): string {
  if (s.gifts.length === 0) return `<section class="card" aria-labelledby="fg-h"><h2 id="fg-h">Beneficiaries and outcomes</h2><div class="empty">Nothing has started yet. Once a payment releases work, each beneficiary or outcome appears here and is kept up to date.</div></section>`;
  const groups = s.proposals.filter((p) => s.gifts.some((g) => g.proposalId === p.id)).map((p) => {
    const rows = s.gifts.filter((g) => g.proposalId === p.id).map((g) => {
      const who = g.beneficiaryFirst || g.outcomeRef || "To be confirmed";
      const steps = g.phases.length ? `<ol class="fg-steps">${g.phases.map((x) => `<li class="${x.state}"><span aria-hidden="true">${x.state === "done" ? "&#10003;" : "&#9675;"}</span> ${esc(x.label)} <span class="muted">${x.when ? (x.state === "done" ? `done ${shortDate(x.when)}` : `due ${shortDate(x.when)}`) : ""}</span></li>`).join("")}</ol>` : "";
      return `<li class="fg-item"><details><summary><b>${esc(who)}</b> <span class="muted">${esc(g.benefit)}</span> <span class="pill ${TONE[g.stage] ?? "blue"}">${esc(g.stage)}</span>${g.percent ? ` <span class="muted">${esc(g.percent)}</span>` : ""}</summary>
        ${g.progressText ? `<p>${esc(g.progressText)}</p>` : ""}${steps}${g.living ? '<p class="muted">Reports continue while it is supported.</p>' : ""}</details></li>`;
    }).join("");
    return `<h3>${esc(p.name)} <span class="muted">${esc(p.id)}</span></h3><ul class="phome-list fg-list">${rows}</ul>`;
  }).join("");
  return `<section class="card" aria-labelledby="fg-h"><h2 id="fg-h">Beneficiaries and outcomes</h2><p class="muted">What your support is doing, as our donors see it. Open one for its steps.</p>${groups}</section>`;
}

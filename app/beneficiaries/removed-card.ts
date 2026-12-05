/**
 * removed-card.ts
 *
 * What it does: the "Removed records" card at the foot of the Beneficiaries page (DECISIONS 508): the records taken out of the lists and kept. Before one is opened the card shows nothing that says who the person is: only the ID, why and when it was removed, and by which side.
 * Who calls it: app/beneficiaries/register-page.ts. Depends on: the rules in modules/07-beneficiaries/kept.ts, the date helper and esc. Pure: the register and the card's own state in, HTML out. The buttons are handled in removed-events.ts.
 * UX: folded away, since it is rarely needed; opening asks for a reason first and says it is written on the record; an opened record is read only, with who opened it before; Put back and Erase are beside it.
 */

import { ageOf, KIND_LABEL, type Register } from "../../modules/07-beneficiaries/beneficiaries";
import { keptSummaries, reasonLabel, type KeptRecord, type KeptSummary } from "../../modules/07-beneficiaries/kept";
import { shortDate } from "../shared/dates";
import { esc } from "../shared/pages";
import { REQ } from "../shared/required-mark";

// The card's own state: which record a reason is being asked for, the record the server gave when it was opened, and what went wrong.
export interface RemovedUi { asking: string; opened: KeptRecord | null; error: string }
export const removedUi: RemovedUi = { asking: "", opened: null, error: "" };

/** The summaries as the server sent them (a live page is never sent the records themselves), or worked out here in the demo, where everything is on the page. */
export const removedList = (reg: Register | undefined): KeptSummary[] => (reg as (Register & { keptList?: KeptSummary[] }) | undefined)?.keptList ?? (reg ? keptSummaries(reg) : []);

// --- One opened record, read only ---
function openedHtml(k: KeptRecord, today: string): string {
  const r = k.record;
  const age = r.dob ? ageOf(r.dob, today) : null;
  const fact = (label: string, value: string): string => (value ? `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>` : "");
  return `<div class="rmv-open" role="region" aria-label="Removed record ${esc(r.id)}"><div class="op-head"><h3>${esc(r.name)}</h3><span class="muted">${esc(r.id)}, ${KIND_LABEL[r.kind]}</span></div>
    <dl class="rmv-facts">${fact("Date of birth", r.dob ? `${shortDate(r.dob)}${age !== null ? ` (${age})` : ""}` : "")}${fact("Gender", r.gender)}${fact("National ID or B-form", r.idNumber)}${fact("Place of birth", r.placeOfBirth)}${fact("Guardian", [r.guardian, r.guardianRelation].filter((x) => x).join(", "))}${fact("Area", r.area)}${fact("Partner's own ID", r.partnerRef)}${fact("Notes", r.notes)}
      ${fact("Removed", `${shortDate(k.at)} by ${k.by} (${k.side === "partner" ? "the partner" : "staff"})`)}${fact("Why", `${reasonLabel(k.reason)}${k.note ? `: ${k.note}` : ""}`)}</dl>
    <p class="muted">Opened ${k.opened.length} time${k.opened.length === 1 ? "" : "s"}: ${k.opened.map((o) => `${esc(shortDate(o.at))} by ${esc(o.by)}, "${esc(o.reason)}"`).join("; ")}.</p>
    <div class="actions"><button type="button" data-rmv="back" data-id="${esc(r.id)}">Put back in the register</button><button type="button" data-rmv="close">Close the record</button></div></div>`;
}

// --- The card ---
export function removedCard(reg: Register | undefined, ui: RemovedUi, today: string): string {
  const list = removedList(reg);
  if (list.length === 0) return "";
  const row = (k: KeptSummary): string => `<tr><td><b>${esc(k.id)}</b></td><td>${KIND_LABEL[k.kind]}</td><td>${esc(reasonLabel(k.reason))}</td><td>${esc(shortDate(k.at))}</td><td>${k.side === "partner" ? "The partner" : "Staff"}</td><td class="n">${k.opened}</td>
      <td class="rmv-acts">${ui.asking === k.id
        ? `<form data-rmv-form="open" data-id="${esc(k.id)}" class="rmv-ask"><label><span>Why do you need to open it? ${REQ}</span><input name="reason" required minlength="5" maxlength="300" autocomplete="off" placeholder="For example an inquiry from the partner"></label><button type="submit" class="primary">Open the record</button><button type="button" data-rmv="cancel">Cancel</button></form>`
        : `<button type="button" data-rmv="ask" data-id="${esc(k.id)}">Open</button>`}</td></tr>`;
  return `<details class="card rmv" id="removed-records"${ui.asking || ui.opened || ui.error ? " open" : ""}><summary><h2>Removed records</h2><span class="pill">${list.length}</span></summary>
    <p class="muted">Taken out of the lists and kept. Nothing here says who a person is until a record is opened. Opening needs a reason, which is written on the record with your name. A record is erased for good only when the law requires it.</p>
    ${ui.error ? `<p class="pf-error" role="alert">${esc(ui.error)}</p>` : ""}
    ${ui.opened ? openedHtml(ui.opened, today) : ""}
    <div class="tablewrap"><table class="rmv-list"><thead><tr><th>ID</th><th>Kind</th><th>Why</th><th>Removed</th><th>By</th><th class="n">Opened</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${list.map(row).join("")}</tbody></table></div></details>`;
}

/**
 * distributions-tab.ts
 *
 * What it does: draws the Distributions tab of a project's window (DECISIONS 532): the totals so far (events, places, people reached, and each thing given), a form to record one event, and the events newest first, one line each.
 * Who calls it: app/projects/project-form.ts. Depends on: modules/40-distributions (the events and their totals), esc and shortDate. Pure: values in, HTML out.
 * Data flow: the project id, the saved events and today -> HTML. The buttons (data-dst) are handled in app/windows/project-distribution-events.ts.
 *
 * Rules:
 * - Rule: counts only. The form says so: a person belongs in the Beneficiary register, not here.
 * - Rule: one line an event; what was given is said in words on that line, and in full in its title.
 * - Rule: a link opens in a new tab and is never fetched by the page.
 */

import { eventsOf, reachedWords, totalsOf, type DistributionEvent, type Distributions } from "../../modules/40-distributions/distributions";
import { shortDate } from "../shared/dates";
import { esc } from "../shared/pages";
import { REQ } from "../shared/required-mark";

export const COUNT_ROWS = 4; // lines offered for the things given; a fifth thing is a second event line, rarely needed
const n = (x: number): string => x.toLocaleString("en-GB");
const given = (e: DistributionEvent): string => e.counts.map((c) => `${n(c.number)} ${c.what}`).join(", ");

function rowHtml(e: DistributionEvent): string {
  const reached = e.reached ? `${n(e.reached)} ${e.reachedKind === "households" ? "households" : "people"}` : "";
  return `<tr><td><b>${esc(shortDate(e.date))}</b></td><td class="clip dst-place" title="${esc(e.place)}">${esc(e.place)}</td><td class="clip dst-lead" title="${esc(e.lead)}">${e.lead ? esc(e.lead) : '<span class="muted">–</span>'}</td>
    <td class="num">${reached || '<span class="muted">–</span>'}</td><td class="clip dst-given" title="${esc([given(e), e.note ?? ""].filter((x) => x !== "").join(". "))}">${esc(given(e)) || '<span class="muted">–</span>'}</td>
    <td>${e.link ? `<a href="${esc(e.link)}" target="_blank" rel="noopener noreferrer">Evidence</a>` : '<span class="muted">–</span>'}</td>
    <td><button type="button" class="dy-x" data-dst="remove" data-id="${esc(e.id)}" aria-label="Remove the distribution of ${esc(shortDate(e.date))} at ${esc(e.place)}" title="Remove this distribution">×</button></td></tr>`;
}

export function distributionsTabHtml(id: string, saved: Distributions, today: string, error = "", attach = false): string {
  const list = eventsOf(saved, id), t = totalsOf(list);
  const tile = (value: string, label: string): string => `<div class="dst-tile"><b>${value}</b><span>${esc(label)}</span></div>`;
  const totals = list.length === 0 ? "" : `<div class="dst-tiles" aria-label="Totals so far">${tile(n(t.events), t.events === 1 ? "distribution" : "distributions")}${tile(n(t.places), t.places === 1 ? "place" : "places")}${t.people ? tile(n(t.people), "people reached") : ""}${t.households ? tile(n(t.households), "households reached") : ""}${t.byItem.slice(0, 6).map((c) => tile(n(c.number), c.what)).join("")}</div>`;
  const counts = Array.from({ length: COUNT_ROWS }, (_, i) => `<div class="dst-count"><label class="sr-only" for="dst-what-${i}">Thing given, line ${i + 1}</label><input id="dst-what-${i}" data-dst-what placeholder="${i === 0 ? "For example Food packs" : "Another thing given"}" autocomplete="off" maxlength="60"><label class="sr-only" for="dst-num-${i}">How many, line ${i + 1}</label><input id="dst-num-${i}" data-dst-num type="number" inputmode="numeric" min="1" step="1" placeholder="How many"></div>`).join("");
  return `<div class="pf-body dy dst">
    ${totals}
    <section class="dy-add" aria-label="Record a distribution"><div class="dst-grid">
      <label class="pf-field"><span>Date ${REQ}</span><input type="date" id="dst-date" value="${esc(today)}" max="${esc(today)}" aria-required="true"></label>
      <label class="pf-field"><span>Place ${REQ}</span><input id="dst-place" aria-required="true" placeholder="Town, village or camp" autocomplete="off" maxlength="120"></label>
      <label class="pf-field"><span>Lead (optional)</span><input id="dst-lead" placeholder="Who led it" autocomplete="off" maxlength="120"></label>
      <label class="pf-field"><span>Reached</span><input id="dst-reached" type="number" inputmode="numeric" min="0" step="1" placeholder="How many"></label>
      <label class="pf-field"><span>Counted as</span><select id="dst-kind"><option value="people">People</option><option value="households">Households</option></select></label></div>
      <fieldset class="dst-counts"><legend>What was given</legend>${counts}</fieldset>
      <div class="dst-grid two"><label class="pf-field"><span>Link to the evidence (optional)</span><input id="dst-link" inputmode="url" placeholder="https://" autocomplete="off" spellcheck="false"></label>
      <label class="pf-field"><span>Note (optional)</span><input id="dst-note" autocomplete="off" maxlength="500" dir="auto"></label></div>
      <div class="dy-actions">${attach ? `<span class="pjf"><button type="button" data-pjf="attach" data-into="dst-link" data-said="dst-filed" data-date="dst-date" data-place="dst-place" data-label="Distribution">Attach a file</button><span id="dst-filed" class="muted" role="status"></span></span>` : ""}<span id="dst-error" class="pf-error" role="alert">${esc(error)}</span><button type="button" class="primary" data-dst="add">Record distribution</button></div>
      <p class="muted">Counts only. Do not name anyone here: a person belongs in the Beneficiary register. ${attach ? "A file you attach is filed in this project's Evidence folder, and its link is put in the Link box. " : ""}${list.length ? `So far: ${esc(reachedWords(t) || "nobody counted yet")}.` : ""}</p></section>
    ${list.length ? `<div class="twrap"><table class="ptable tight dst-table"><thead><tr><th>Date</th><th>Place</th><th>Lead</th><th class="num">Reached</th><th>Given</th><th>Evidence</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${list.map(rowHtml).join("")}</tbody></table></div>` : '<div class="empty">No distributions yet. Record the first one above: where, when, and what was given.</div>'}
  </div>`;
}

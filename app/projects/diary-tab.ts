/**
 * diary-tab.ts
 *
 * What it does: draws the Diary tab of a project's window (DECISIONS 530): how the project stands against its dates, a short form to add a dated update, and the updates newest first, each with its link and, where the work is blocked, who is waited for and for how long.
 * Who calls it: app/projects/project-form.ts. Depends on: modules/38-diary (the entries and the standing), esc and shortDate. Pure: values in, HTML out.
 * Data flow: the project, its entries and today -> HTML. The buttons (data-dry) are handled in app/windows/project-diary-events.ts.
 *
 * Rules:
 * - Rule: an update is shown as typed. Its direction follows its language (dir="auto"), so Urdu reads right to left beside English.
 * - Rule: a link opens in a new tab and is never fetched by the page.
 * - Rule: an open wait is the loudest thing in the list: it says who is waited for and for how many days.
 */

import { entriesOf, isOpenBlock, type Diary, type DiaryEntry } from "../../modules/38-diary/diary";
import { daysBetween, projectStanding, type Standing } from "../../modules/38-diary/standing";
import type { GiftProject } from "../../modules/06-projects/projects";
import { shortDate } from "../shared/dates";
import { esc } from "../shared/pages";
import { REQ } from "../shared/required-mark";

// --- The standing, as a pill ---
const PILL: Record<Standing["id"], string> = { none: "", open: "ready", late: "review", "on-time": "ready", "done-late": "unrouted", done: "ready" };
export const standingPill = (s: Standing): string => `<span class="pill ${PILL[s.id]}"${s.days > 0 ? ` title="${s.days} day${s.days === 1 ? "" : "s"} past the planned end"` : ""}>${esc(s.label)}${s.days > 0 ? ` · ${s.days}d` : ""}</span>`;
const days = (n: number): string => (n === 0 ? "today" : `${n} day${n === 1 ? "" : "s"}`);

// --- One update ---
function entryHtml(e: DiaryEntry, today: string): string {
  const wait = !e.waitingFor ? "" : isOpenBlock(e)
    ? `<div class="dy-wait"><span class="pill review">Waiting for ${esc(e.waitingFor)} · ${days(Math.max(0, daysBetween(e.date, today)))}</span><button type="button" data-dry="done" data-id="${esc(e.id)}">No longer waiting</button></div>`
    : `<div class="dy-wait muted">Waited for ${esc(e.waitingFor)} for ${days(Math.max(0, daysBetween(e.date, e.clearedAt ?? e.date)))}, until ${esc(shortDate(e.clearedAt ?? ""))}.</div>`;
  return `<li class="dy-entry${isOpenBlock(e) ? " blocked" : ""}"><div class="dy-when"><b>${esc(shortDate(e.date))}</b><span class="muted">${esc(e.by)}</span></div>
    <div class="dy-body"><p dir="auto">${esc(e.text)}</p>${e.link ? `<a href="${esc(e.link)}" target="_blank" rel="noopener noreferrer">Open the link</a>` : ""}${wait}</div>
    <button type="button" class="dy-x" data-dry="remove" data-id="${esc(e.id)}" aria-label="Remove the update of ${esc(shortDate(e.date))}" title="Remove this update">×</button></li>`;
}

// --- The tab ---
export function diaryTabHtml(g: Partial<GiftProject>, id: string, diary: Diary, today: string, error = "", attach = false): string {
  const list = entriesOf(diary, id), open = list.filter(isOpenBlock).length, s = projectStanding(g, today);
  const fact = (label: string, value: string): string => (value ? `<span><span class="muted">${label}</span> ${esc(value)}</span>` : "");
  return `<div class="pf-body dy">
    <div class="dy-head">${standingPill(s)}${fact("Start", g.start ? shortDate(g.start) : "")}${fact("Planned end", g.plannedEnd ? shortDate(g.plannedEnd) : "")}${fact("Finished", g.actualEnd ? shortDate(g.actualEnd) : "")}${fact("Place", g.place ?? "")}${fact("Lead", g.lead ?? "")}${open ? `<span class="pill review">${open} waiting</span>` : ""}</div>
    ${s.id === "none" ? '<p class="muted">This project has no dates yet. Give it a start and a planned end on the Details tab, and it will say here whether it is on time.</p>' : ""}
    <section class="dy-add" aria-label="Add an update"><div class="dy-grid">
      <label class="pf-field"><span>Date ${REQ}</span><input type="date" id="dy-date" value="${esc(today)}" max="${esc(today)}" aria-required="true"></label>
      <label class="pf-field dy-wide"><span>What happened ${REQ}</span><textarea id="dy-text" aria-required="true" rows="2" dir="auto" placeholder="A few words, in any language"></textarea></label>
      <label class="pf-field"><span>Link (optional)</span><input id="dy-link" inputmode="url" placeholder="https://" autocomplete="off" spellcheck="false"></label>
      <label class="pf-field"><span>Blocked? Waiting for</span><input id="dy-wait" placeholder="For example Accounts" autocomplete="off"></label></div>
      <div class="dy-actions">${attach ? `<span class="pjf"><button type="button" data-pjf="attach" data-into="dy-link" data-said="dy-filed" data-date="dy-date" data-label="Update">Attach a file</button><span id="dy-filed" class="muted" role="status"></span></span>` : ""}<span id="dy-error" class="pf-error" role="alert">${esc(error)}</span><button type="button" class="primary" data-dry="add">Add update</button></div>
      <p class="muted">Keep people's personal details out of an update: say "house 41", not a name.${attach ? " A file you attach is filed in this project's Evidence folder of your document store, and its link is put in the Link box. Attach a photo of a person only where they agreed to it." : ""}</p></section>
    ${list.length ? `<ol class="dy-list" aria-label="Updates, newest first">${list.map((e) => entryHtml(e, today)).join("")}</ol>` : '<div class="empty">No updates yet. Add the first one above: what happened, and when.</div>'}
  </div>`;
}

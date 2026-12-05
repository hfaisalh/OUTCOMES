/**
 * waiting-card.ts
 *
 * What it does: draws the "Waiting for" card of the Projects page (DECISIONS 530): every open wait across the projects, longest first, and a line that adds them up by who is waited for.
 * Who calls it: app/projects/projects-page.ts. Depends on: modules/38-diary/diary.ts, esc and shortDate. Pure: values in, HTML out.
 * Data flow: the diary, the projects' names and today -> HTML. A row opens its project on the Diary tab (data-pj="open" with data-tab).
 *
 * Rule: the card is not drawn when nothing is waited for, so a quiet day shows a quiet page.
 */

import { waitingByWhom, waitingList, type Diary } from "../../modules/38-diary/diary";
import { shortDate } from "../shared/dates";
import { esc } from "../shared/pages";

export function waitingCard(diary: Diary | null | undefined, projectName: (id: string) => string, today: string): string {
  const list = diary ? waitingList(diary, today) : [];
  if (list.length === 0) return "";
  const who = waitingByWhom(list);
  return `<div class="card wt"><h2>Waiting for <span class="muted">(${list.length})</span></h2>
    <p class="muted">Work that is blocked, longest wait first. ${who.map((w) => `<b>${esc(w.who)}</b>: ${w.items}`).join(" · ")}</p>
    <div class="twrap"><table class="ptable gridlines"><thead><tr><th>Project</th><th>Waiting for</th><th class="num">Days</th><th>Since</th><th>What</th></tr></thead><tbody>
    ${list.map((w) => `<tr class="rowlink" data-pj="open" data-tab="diary" data-id="${esc(w.entry.projectId)}" tabindex="0"><td class="clip"><b>${esc(projectName(w.entry.projectId))}</b></td><td>${esc(w.entry.waitingFor ?? "")}</td><td class="num">${w.days}</td><td>${esc(shortDate(w.entry.date))}</td><td class="clip" dir="auto" title="${esc(w.entry.text)}">${esc(w.entry.text)}</td></tr>`).join("")}
    </tbody></table></div></div>`;
}

/**
 * review-decision.ts
 *
 * What it does: the last tab of the review window (DECISIONS 322, 360): the steps of the gift with their dates, what was sent back before, and the decision. At Review the decision is Reviewed, which is offered only once the reviewer has ticked everything there is to look at, or Reject with a reason. At any other step it is the one next step.
 * Who calls it: app/allocation/progress-window.ts. Depends on: the steps of a gift (modules/12-progress/progress.ts), the ticks (review-checks.ts), shared dates and symbols, esc and View. Pure: the gift's standing and the ticks in, HTML out.
 * Data flow: the buttons are the ones the Progress rows use (data-prg="next" and "reject"), handled in app/shared/list-events.ts; the ticks are handled in progress-window-session.ts.
 *
 * Rules:
 * - Rule: Reviewed stays off until every tab asked for is ticked, and says which are left, so a reviewer cannot mark work reviewed without looking at it. This guards the screen only: the server accepts the step as it always did.
 * - Rule: Reject needs no ticks, because a reviewer may find the problem on the first tab.
 */

import { STAGE_VERBS, type StageId } from "../../modules/12-progress/progress";
import { shortDate } from "../shared/dates";
import { SYM } from "../shared/symbols";
import { esc, type View } from "../shared/pages";
import { standingsOf } from "./progress-page";
import { askedFor, allTicked, CHECK_WORDS, type ReviewChecks } from "./review-checks";

type Standing = ReturnType<typeof standingsOf>[number];

export function reviewStepsHtml(v: View, s: Standing, key: string, checks: ReviewChecks, hasReport: boolean): string {
  const steps = s.steps.map((x) => `<tr><td>${esc(x.label)}</td><td>${x.done ? `${SYM.ok} ${esc(shortDate(x.doneAt))}` : '<span class="muted">Not yet</span>'}</td><td class="num">${esc(shortDate(x.due))}</td><td>${x.lateDays > 0 ? `<span class="pill unrouted">Late ${x.lateDays} day${x.lateDays === 1 ? "" : "s"}</span>` : ""}</td></tr>`).join("");
  const rejections = (v.progress?.records ?? []).filter((r) => r.key === key && r.kind === "reject").sort((a, b) => b.at.localeCompare(a.at));
  const history = rejections.length ? `<section class="gw-card"><h3>Sent back before</h3><ul class="pw-hist">${rejections.map((r) => `<li><b>${esc(shortDate(r.at))}</b> ${esc(r.reason ?? "")} <span class="muted">${esc(r.by)}</span></li>`).join("")}</ul></section>` : "";
  const back = s.sentBack ? `<div class="note warnnote" role="status">${SYM.pastDue} Sent back to the partner (${esc(s.sentBack.phase)}): ${esc(s.sentBack.reason)}</div>` : "";
  const any = s.steps.some((x) => x.done);
  const atReview = s.next?.id === "review";
  const asked = askedFor(hasReport), ready = allTicked(checks, hasReport);
  const list = `<ul class="rv-list">${asked.map((id) => `<li class="${checks[id] ? "ok" : ""}"><span aria-hidden="true">${checks[id] ? "✓" : "○"}</span> ${esc(CHECK_WORDS[id])} <span class="sr-only">${checks[id] ? "Ticked" : "Not ticked yet"}</span></li>`).join("")}</ul>`;
  const decision = !s.next ? `<p class="muted">Every step of this gift is taken.</p>`
    : atReview
      ? `${list}<div class="pw-decide"><button type="button" class="primary" data-prg="next" data-key="${esc(key)}" data-prgwinclose="1"${ready ? "" : " disabled"}>Reviewed</button>${ready ? "" : `<span class="muted rv-hint">Tick each tab above first. ${asked.filter((id) => !checks[id]).length} left.</span>`}
         <label class="pw-why"><span>If it is not right, say why, so the partner knows what to put right</span><input class="rj" data-rj="${esc(key)}" placeholder="Reason, to reject" aria-label="Reason for rejecting the work"></label>
         <button type="button" data-prg="reject" data-key="${esc(key)}" data-prgwinclose="1">Reject, send back to the partner</button></div>`
      : `<div class="pw-decide"><button type="button" class="primary" data-prg="next" data-key="${esc(key)}">${esc(s.next.kind === "phase" ? `Done: ${s.next.label}` : STAGE_VERBS[s.next.id as StageId])}</button></div>`;
  return `${back}<section class="gw-card"><h3>Steps</h3><div class="tablewrap"><table><thead><tr><th>Step</th><th>Taken</th><th class="num">Due</th><th><span class="sr-only">Late</span></th></tr></thead><tbody>${steps}</tbody></table></div></section>
    ${history}
    <section class="gw-card"><h3>${atReview ? "Your decision" : "Next step"}</h3>${decision}${any ? `<p><button type="button" data-prg="undo" data-key="${esc(key)}" title="Take the latest step back">Undo the latest step</button></p>` : ""}</section>`;
}

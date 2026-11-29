/**
 * progress-window.ts
 *
 * What it does: the window that opens on one gift of the Progress page (DECISIONS 322, 360). At Review it is the reviewer's workspace, in tabs: the Gift, the Beneficiary or Outcome it funds, and the Donor report the donor will receive, each to look over and tick, then Review, where Reviewed is offered once everything is ticked, or the work is rejected with a reason. At any other step it opens on the Steps with the one next button.
 * Who calls it: app/allocation/progress-window-session.ts, which draws it outside the page so a redraw does not close it. Depends on: standingsOf and the gift lookup (progress-page.ts), the tab files review-gift-tab.ts, review-subject-tab.ts, review-report-tab.ts and review-decision.ts, the window tabs (shared/window-tabs.ts) and the escape helper. Pure: a View, a gift key and the ticks in, HTML out.
 * Data flow: the buttons are the same ones the rows used (data-prg="next" and "reject"), handled in app/shared/list-events.ts; data-prgwinclose closes the window as the action is sent. A click on a tab only shows and hides panels (window-tabs-events.ts), so the reason being typed is never lost.
 *
 * Rules:
 * - Rule: review is the check that everything is appropriate and adequate for the donor report, after the partner has done the work, so the reviewer sees the gift, the beneficiary or outcome and the report before deciding.
 * - Rule: a tab that has nothing to show (no report template) is left out, and is not asked for.
 */

import { siteBadge } from "../shared/site-chip";
import { esc, type View } from "../shared/pages";
import { windowTabs, winPanel, winTabOf, type WinTab } from "../shared/window-tabs";
import { giftUnitsOf, standingsOf } from "./progress-page";
import { noChecks, type CheckId, type ReviewChecks } from "./review-checks";
import { reviewStepsHtml } from "./review-decision";
import { reviewGiftHtml } from "./review-gift-tab";
import { reviewReport } from "./review-report-tab";
import { reviewSubjectHtml, subjectKind } from "./review-subject-tab";

// A tick under a tab, so the reviewer says out loud that this tab was looked at.
const tick = (id: CheckId, text: string, on: boolean): string => `<label class="rv-check"><input type="checkbox" data-rv-check="${id}"${on ? " checked" : ""}> ${esc(text)}</label>`;

export function progressWindowHtml(v: View, key: string, checks: ReviewChecks = noChecks()): string {
  const s = standingsOf(v).find((x) => x.key === key);
  if (!s || !s.allocated) return "";
  const u = giftUnitsOf(v).get(key);
  const partner = (v.projects ?? []).find((p) => p.id === s.partnerId)?.name ?? s.partnerId;
  const itemName = u ? u.w.itemName : key;
  const kind = subjectKind(v, key);
  const subjectLabel = kind === "beneficiary" ? "Beneficiary" : kind === "outcome" ? "Outcome" : "What it funds";
  const report = reviewReport(v, key);
  const atReview = s.next?.id === "review";
  // What the gift funds, in a word, for the Gift tab.
  const funds = kind === "outcome" ? esc((v.allocations?.records ?? []).filter((r) => r.key === key && r.to === undefined && r.kind === "outcome").map((r) => r.outcomeRef).join(", ")) : kind === "beneficiary" ? esc((v.allocations?.records ?? []).filter((r) => r.key === key && r.to === undefined).map((r) => (v.beneficiaries?.records ?? []).find((b) => b.id === (v.enrolments?.records ?? []).find((e) => e.id === r.enrolmentId)?.beneficiaryId)?.name ?? "").filter(Boolean).join(", ")) : '<span class="muted">Not allocated</span>';
  const mark = (id: CheckId, label: string): string => (atReview && checks[id] ? `${label} (checked)` : label);
  const tabList: WinTab[] = atReview
    ? [{ id: "gift", label: mark("gift", "Gift") }, { id: "subject", label: mark("subject", subjectLabel) }, ...(report ? [{ id: "report", label: mark("report", "Donor report") }] : []), { id: "review", label: "Review" }]
    : [{ id: "review", label: "Steps" }, { id: "gift", label: "Gift" }, { id: "subject", label: subjectLabel }, ...(report ? [{ id: "report", label: "Donor report" }] : [])];
  const tab = winTabOf(v.winTabs?.["prg"], key, tabList);
  const panel = (id: string, inner: string): string => `<div class="pf-body gw" ${winPanel("prg", id, tab)}>${inner}</div>`;
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-label="Gift progress" data-prgwinclose="overlay"><div class="pf-box">
    <header role="none" class="gw-head"><div><h2>${u ? siteBadge(u.w.site, u.w.currency) : ""}${esc(itemName)}</h2><div class="gw-sub"><span class="muted">${esc([partner, s.batch !== undefined ? `Batch ${s.batch}` : "", s.ongoing && (s.round ?? 1) > 1 ? `Ongoing, round ${s.round}` : "", atReview ? "Ready for your review" : ""].filter(Boolean).join(" · "))}</span></div></div><button data-prgwinclose="x" aria-label="Close">Close</button></header>
    ${windowTabs("prg", key, tabList, tab, "What to look at")}
    ${panel("gift", `${reviewGiftHtml(v, key, partner, s.batch, funds)}${atReview ? tick("gift", "I have checked the gift", checks.gift) : ""}`)}
    ${panel("subject", `${reviewSubjectHtml(v, key, itemName, partner)}${atReview ? tick("subject", `I have checked the ${subjectLabel.toLowerCase()}`, checks.subject) : ""}`)}
    ${report ? panel("report", `${report.html}${atReview ? tick("report", "I have read the donor report and it is right and complete", checks.report) : ""}`) : ""}
    ${panel("review", reviewStepsHtml(v, s, key, checks, report !== null))}
  </div></div>`;
}

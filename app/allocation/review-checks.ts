/**
 * review-checks.ts
 *
 * What it does: the ticks a reviewer gives while looking over a gift before marking it reviewed (DECISIONS 360): the gift, the beneficiary or outcome, and the donor report. Reviewed can be pressed only once each tab there is to look at has been ticked.
 * Who calls it: the review window (app/allocation/progress-window.ts and its tab files) and its session (progress-window-session.ts). Depends on: nothing. Pure.
 * Data flow: the window's state holds one set of ticks for the gift it shows; a tick changes it and the window is drawn again; opening another gift starts with no ticks. Nothing is saved: the ticks are a reviewer's own checklist, not a record.
 *
 * Rule: a tab that is not there (no report template) cannot be ticked and is not asked for.
 */

export type CheckId = "gift" | "subject" | "report";
export type ReviewChecks = Record<CheckId, boolean>;
export const noChecks = (): ReviewChecks => ({ gift: false, subject: false, report: false });

// The ticks asked for, given which tabs exist.
export const askedFor = (hasReport: boolean): CheckId[] => (hasReport ? ["gift", "subject", "report"] : ["gift", "subject"]);
export const allTicked = (c: ReviewChecks, hasReport: boolean): boolean => askedFor(hasReport).every((id) => c[id]);

export const CHECK_WORDS: Record<CheckId, string> = {
  gift: "I have checked the gift: who gave, what it paid for, the payments and who it is assigned to.",
  subject: "I have checked the beneficiary or outcome: the details are complete and right.",
  report: "I have read the donor report and it is right and complete.",
};

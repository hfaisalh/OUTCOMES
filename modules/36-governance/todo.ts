/**
 * todo.ts
 *
 * What it does: what in Governance needs a person today (DECISIONS 515): a profile that was started and is not confirmed, or is due or lapsed; due diligence files that are due or lapsed; mandates waiting for signatures; MoUs waiting for our signatures, due or expired; and your own documents that are running out. Used by the Home page so Governance is not forgotten once it is set up.
 * Who calls it: app/home/today-guide.ts, and the tests. Depends on: profile.ts and files.ts. Pure: the records and today in; counts, words and the tab to open out.
 *
 * Rule: an untouched profile is not counted. Starting Governance is a choice; this only reminds about what was started.
 */

import { fileStanding } from "./files.js";
import { mouStanding } from "./mous.js";
import { expiriesOf, standingOf } from "./profile.js";
import { withMous, type Governance } from "./types.js";

export interface GovernanceTodo { count: number; words: string; page: "gov-mous" | "gov-mandates" | "gov-files" | "gov-profile" }

export function governanceTodo(g: Governance, today: string): GovernanceTodo {
  const standing = standingOf(g.profile, today);
  const profile = standing === "draft" || standing === "due" || standing === "lapsed" ? 1 : 0;
  const files = g.files.filter((x) => ["due", "lapsed"].includes(fileStanding(x, today))).length;
  const signing = g.mandates.filter((m) => m.status === "signing").length;
  const all = withMous(g).mous;
  const mouSign = all.filter((m) => m.status === "signing").length, mouDue = all.filter((m) => ["due", "expired"].includes(mouStanding(m, today))).length;
  const n = (x: number, one: string, many: string): string => `${x} ${x === 1 ? one : many}`;
  const docs = expiriesOf(g.profile.form, today).length;
  const parts = [docs ? (docs === 1 ? "1 of your documents is running out or has run out" : `${docs} of your documents are running out or have run out`) : "", mouSign ? n(mouSign, "MoU waits", "MoUs wait") + " for our signatures" : "", mouDue ? n(mouDue, "MoU is", "MoUs are") + " due for renewal or expired" : "", signing ? n(signing, "mandate waits", "mandates wait") + " for signatures" : "", files ? n(files, "due diligence file is", "due diligence files are") + " due or lapsed" : "", profile ? (standing === "draft" ? "your profile is not confirmed as current" : standing === "due" ? "your profile is due for renewal" : "your profile has lapsed") : ""].filter((x) => x !== "");
  const words = parts.length === 0 ? "" : `${parts.join("; ").replace(/^./, (c) => c.toUpperCase())}.`;
  return { count: profile + files + signing + mouSign + mouDue + docs, words, page: mouSign || mouDue ? "gov-mous" : signing ? "gov-mandates" : files ? "gov-files" : "gov-profile" };
}

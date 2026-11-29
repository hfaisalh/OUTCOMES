/**
 * values.ts
 *
 * What it does: works out the words of one message (DECISIONS 352): the value of every field of the template catalogue for one gift, and which conditions are true (payments behind, first report, last report, a photo, a shared outcome). These are what a template merges, and what the file carries for a receiving tool.
 * Who calls it: build.ts, and the tests. Depends on: the catalogue (modules/22-templates/fields.ts) and the gift's facts. Pure.
 * Data flow: a gift's facts, the kind of message, the round, the settings and the report link in; the values and the flags out.
 *
 * Rules:
 * - Rule (privacy): a value is only ever taken from the facts, which hold the donor's display name and the beneficiary's first name and nothing else. Every field of the catalogue is present, empty when there is nothing to say, so the file's columns never change.
 * - Rule: the photo is empty and has_photo is false, because OUTCOMES does not hold photos yet.
 * - Rule: last_report is true for a report that is the only one (a gift paid once, or work that is delivered) and for the report that ends a repeating one.
 */

import { FIELDS } from "../22-templates/fields.js";
import { dmy, type GiftFacts } from "./facts.js";
import type { Kind, Settings } from "./types.js";

export interface MergeContext { settings: Settings; graceDays: number; renewalDays: number; reportLink: string; kind: Kind; round: number }

const DAY = 86_400_000;
export const addDays = (iso: string, days: number): string => (iso === "" ? "" : new Date(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10));

export function mergeFor(f: GiftFacts, c: MergeContext): { values: Record<string, string>; flags: Record<string, boolean> } {
  const said: Record<string, string> = {
    supporter: f.donorName, organisation: c.settings.organisation, benefit: f.benefit, amount: f.amount, since: f.since, project: f.project, partner: f.partner,
    progress: f.progressText, percent: f.percent, next_due: f.nextDue, beneficiary_first_name: f.beneficiaryFirst, beneficiary_photo: "", report_link: c.reportLink,
    outcome_ref: f.outcomeRef, completed_on: dmy(f.completedOn || f.planCompletedOn || f.stoppedOn), renew_by: dmy(addDays(f.planCompletedOn, c.renewalDays)),
    grace_days: String(c.graceDays), giving_link: c.settings.givingUrl,
  };
  const values = Object.fromEntries(FIELDS.map((x) => [x.id, said[x.id] ?? ""]));
  const flags = {
    behind: f.behindDays > 0,
    first_report: c.kind === "report" && c.round === 1,
    last_report: c.kind === "report" && (!f.living || f.progress.ongoing !== true),
    has_photo: false,
    shared_outcome: f.shared,
  };
  return { values, flags };
}

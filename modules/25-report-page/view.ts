/**
 * view.ts
 *
 * What it does: works out what the report page of one message says (DECISIONS 355): the template of the message merged with today's facts about the gift, the phases of the gift, and the donor's other reports. The page is therefore always up to date, while the email stays the record of what was sent.
 * Who calls it: the server's report handler and the tests. Depends on: the outbox (facts, values, types), the template rules (render, validate), page-report.ts for the model and kinds. Pure.
 * Data flow: the message, the records of the organisation (as the outbox gathers them), the library and the settings in; a ReportModel out.
 *
 * Rules:
 * - Rule (privacy): only the fields of the catalogue are merged, from facts that hold the donor's display name and the beneficiary's first name and nothing else. The password and the link are blanked here, so neither can appear on the page.
 * - Rule: when the gift can no longer be found, or its template was removed, the page falls back to what the message held when it was made, and says nothing it did not hold.
 * - Rule: the donor's other reports are offered only when the caller says the donor proved who they are by a code. A report that was never downloaded or sent, or whose link is switched off, is not offered.
 */

import type { ReportField } from "../22-templates/fields.js";
import { renderTemplate, escapeHtml } from "../22-templates/render.js";
import type { Template } from "../22-templates/templates.js";
import { knownOf } from "../22-templates/validate.js";
import { gatherFacts, type GatherInput } from "../23-outbox/facts.js";
import { mergeFor } from "../23-outbox/values.js";
import { kindLabel, type Instruction, type Outbox } from "../23-outbox/types.js";
import { dmy } from "../23-outbox/facts.js";
import { accessOf } from "./access.js";
import { splitMail, type OtherReport, type PhaseLine, type ReportModel } from "./page-report.js";

export interface ViewInput { gather: GatherInput; library: Template[]; extras: ReportField[]; box: Outbox; graceDays: number; renewalDays: number; org: string; orgName: string; showOthers: boolean }

const day = (iso: string): string => dmy(iso.slice(0, 10));

export function reportModel(i: Instruction, v: ViewInput): ReportModel {
  const facts = gatherFacts(v.gather).find((f) => f.key === i.giftKey);
  const settings = { ...v.box.settings, organisation: v.box.settings.organisation || v.orgName };
  const merged = facts ? mergeFor(facts, { settings, graceDays: v.graceDays, renewalDays: v.renewalDays, reportLink: "#report", kind: i.kind, round: i.round ?? 1, sendDate: i.sendDate, password: "", withPassword: false }) : { values: { ...i.mergeValues, report_password: "", report_link: "#report" }, flags: { ...i.flags, with_password: false } };
  const template = v.library.find((t) => t.id === i.templateId);
  const mail = template ? renderTemplate(template.html, knownOf(v.extras), merged, true).text : `<p>${escapeHtml(merged.values["progress"] ?? "")}</p>`;
  const { body, styles } = splitMail(mail);
  const phases: PhaseLine[] = (facts?.progress.steps ?? []).filter((s) => s.kind === "phase").map((s) => ({ label: s.label, state: s.done ? "done" : s.due !== "" ? "due" : "later", when: s.done ? day(s.doneAt) : day(s.due) }));
  const others: OtherReport[] = !v.showOthers ? [] : v.box.records.filter((o) => o.donorId === i.donorId && o.id !== i.id && o.kind === "report" && accessOf(o.access).revokedAt === "" && (o.status === "sent" || o.status === "exported")).sort((a, b) => b.sendDate.localeCompare(a.sendDate)).map((o) => ({ title: `${kindLabel(o.kind)}: ${o.benefit}`, date: day(o.sendDate), href: `/r/${v.org}/${o.reportToken}` }));
  return { org: settings.organisation, title: `${kindLabel(i.kind)}: ${i.benefit}`, bodyHtml: body, styles, phases, others };
}

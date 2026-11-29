/**
 * starters.ts
 *
 * What it does: the three starter templates (DECISIONS 350): a progress report, a payment reminder note and a feedback request. They are plain, neutral emails (one column about 600 pixels wide, a table layout and inline styles, which is what mail programs read reliably) that use the catalogue's fields and conditions, so an organisation can send something sensible on the first day and replace the look later with HTML from its own email tool.
 * Who calls it: templates.ts (adding the starters and resetting one) and the tests. Depends on: validate.ts for the kinds only. Pure.
 * Data flow: static text out. The organisation's name is a field, so nothing here is MWF's.
 *
 * Rules:
 * - Rule: the wording is neutral and holds no name of an organisation, so it can be used by any of them.
 * - Rule: the payment reminder in the progress report is only shown when payments are behind, and says what happens if they do not go through (DECISIONS 339).
 */

import type { Kind } from "./validate.js";

export interface Starter { key: string; name: string; kind: Kind; subject: string; html: string }

// One shared layout: a grey page, a white 600 pixel card, a heading line and a footer line. The body is what differs.
const page = (title: string, rows: string): string => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f4f8"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2937"><tr><td style="padding:24px 28px 8px;font-size:20px;font-weight:bold">${title}</td></tr>${rows}<tr><td style="padding:16px 28px 24px;font-size:12px;color:#6b7280">Sent by {{organisation}}</td></tr></table></td></tr></table>`;
const row = (inner: string): string => `<tr><td style="padding:8px 28px">${inner}</td></tr>`;
const button = (label: string): string => `<a href="{{report_link}}" style="display:inline-block;background:#284aa0;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px">${label}</a>`;
const note = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#fdf1d8;color:#6b4a00;padding:12px 14px;border-radius:6px">We have not received your latest payment. If it does not go through, this sponsorship will be detached from you.</td></tr></table>`;

export const STARTERS: Starter[] = [
  {
    key: "report", name: "Progress report", kind: "report", subject: "An update on your {{benefit}}",
    html: page("Your {{benefit}} update", [
      row("Dear {{supporter}},"),
      `{{#if first_report}}${row("Thank you for your gift. This is the first update on how it is being used.")}{{/if}}`,
      row("{{progress}} That is {{percent}} of the work done. The next step is due on {{next_due}}."),
      row("Your gift of {{amount}} since {{since}} supports {{beneficiary_first_name}} at {{project}}, through {{partner}}."),
      `{{#if has_photo}}${row('<img src="{{beneficiary_photo}}" width="200" alt="{{beneficiary_first_name}}" style="border-radius:6px">')}{{/if}}`,
      `{{#if shared_outcome}}${row("Your gift is shared with other supporters, and the work is reported to each of you.")}{{/if}}`,
      `{{#if behind}}${row(note)}{{/if}}`,
      `{{#if last_report}}${row("This is the last update for this gift. Thank you for what you have made possible.")}{{/if}}`,
      row(button("See the full report")),
    ].join("")),
  },
  {
    key: "reminder", name: "Payment reminder note", kind: "reminder", subject: "A note about your {{benefit}}",
    html: page("A note about your {{benefit}}", [
      row("Dear {{supporter}},"),
      row(note),
      row("If you have already paid, thank you, and please ignore this note."),
    ].join("")),
  },
  {
    key: "feedback", name: "Feedback request", kind: "feedback", subject: "How did we do, {{supporter}}?",
    html: page("How was your experience?", [
      row("Dear {{supporter}},"),
      row("Your {{benefit}} with {{project}} has reached a good point. We would like to know how it went for you and whether you were satisfied with our service."),
      row("Reply to this email with a few words, or open the full report first."),
      row("If you would like to keep giving, or take part again, we would be glad to hear from you."),
      row(button("See the full report")),
    ].join("")),
  },
];

export const starterByKey = (key: string): Starter | undefined => STARTERS.find((s) => s.key === key);

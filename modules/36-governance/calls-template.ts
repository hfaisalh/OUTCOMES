/**
 * calls-template.ts
 *
 * What it does: the template of a call for proposal (DECISIONS 515): the brief, the benefits to cost, the budget rules, the timeline, the payment terms, the reports wanted, the compliance asked, who may apply, how proposals are scored, and what to send. Kept apart from templates.ts so each file holds one subject.
 * Who calls it: calls.ts (the rules) and app/governance (the screens). Depends on: forms.ts. Pure data.
 * Where it comes from: the call for proposal MWF shared, plus what its agreements later had to settle (payment conditions, reports, exchange rate), so the call says it first.
 */

import type { Field, Template } from "./forms.js";

const f = (id: string, label: string, kind: Field["kind"] = "text", more: Partial<Field> = {}): Field => ({ id, label, kind, ...more });
const req = { required: true };

// The reports a call may ask for. A call ticks the ones it wants and gives each a due date.
export const REPORT_TYPES = ["Ground situation report", "Weekly update", "Interim update", "Completion report (narrative)", "Financial report (budget against actual, with bills)", "Signed distribution lists", "Post-distribution monitoring", "Feedback and complaints summary", "Case stories with consent", "Photos and video with consent", "Payment acknowledgement note"] as const;
// The conditions an instalment may wait for.
export const PAY_CONDITIONS = ["On signature by both sides", "On receipt of the payment acknowledgement", "On the interim update, accepted", "On half of the planned delivery, shown", "On the final reports, accepted", "On a date"] as const;
export const APPLICANTS = ["Any registered organisation", "Organisations with a current due diligence file", "Named organisations only"] as const;

export const CALL: Template = [
  { id: "brief", title: "The brief", about: "What is wanted and why. Called from the mandate, then written for the reader.", fields: [
    f("title", "Title of the call", "text", req), f("summary", "Summary, in two or three sentences", "long", req), f("why", "Why this project", "long", req), f("who", "Who it is for", "long", req),
    f("where", "Country and places", "text", req), f("results", "Results wanted", "long", req), f("plan", "What the implementation plan must explain", "long"),
  ] },
  { id: "benefits", title: "Benefits to cost", about: "Each is priced separately, so all or part can be funded.", fields: [f("perUnit", "Show the cost per", "text", { hint: "For example: household" })], lists: [
    { id: "lines", title: "Budget lines", max: 30, addLabel: "Add a line", columns: [f("benefit", "Benefit", "text", req), f("include", "What to include"), f("unit", "Unit"), f("target", "Target number", "number"), f("benchmark", "Earlier or benchmark cost", "number")] },
  ] },
  { id: "budget", title: "Budget rules and other costs", about: "The ceiling and how it may be shared.", fields: [
    f("ceiling", "Ceiling (all costs included)", "number", req), f("currency", "Currency of the agreement", "text", req), f("direct", "Least share for direct delivery", "percent", req), f("support", "Most for support and administration", "percent", req),
    f("quotes", "Quotes needed for each main item", "number"), f("localCurrency", "Local currency of the budget"), f("fx", "Who bears a loss on exchange; what happens to a gain", "long"), f("otherCosts", "Other costs to itemise (media, bank charges, monitoring)", "long"),
  ] },
  { id: "timeline", title: "Timeline", about: "Every date a partner must plan for.", fields: [
    f("questionsBy", "Questions by", "date"), f("deadline", "Proposals in by", "date", req), f("decisionBy", "Decision by", "date", req), f("signBy", "Agreement signed by", "date"),
    f("start", "Project starts", "date", req), f("end", "Project ends", "date", req), f("finalBy", "Final reports by", "date", req),
  ] },
  { id: "payment", title: "Payment terms", about: "Each instalment, its share and what it waits for. The shares add up to 100.", fields: [f("payNote", "Anything else about payment", "long")], lists: [
    { id: "instalments", title: "Instalments", max: 12, addLabel: "Add an instalment", columns: [f("share", "Share", "percent", req), f("condition", "Released", "choice", { options: PAY_CONDITIONS, ...req }), f("note", "Detail")] },
  ] },
  { id: "reports", title: "Reports and updates", about: "What must come back, and when.", fields: [f("branding", "Branding and consent", "long")], lists: [
    { id: "reports", title: "Reports wanted", max: 20, addLabel: "Add a report", columns: [f("report", "Report", "choice", { options: REPORT_TYPES, ...req }), f("when", "When (a date, or a rhythm in words)", "text", req)] },
  ] },
  { id: "compliance", title: "Compliance and who may apply", about: "What a partner must hold and promise. A partner with a current profile sends it as its pack.", fields: [
    f("applicants", "Who may apply", "choice", { options: APPLICANTS, ...req }), f("invited", "Organisations invited", "long"), f("pack", "Ask for the standing profile (due diligence pack)", "yesno", req), f("screening", "Screening lists a partner must use", "long"),
    f("incidentHours", "Hours to report an incident", "number", req), f("recordYears", "Years to keep records", "number", req), f("subpartners", "Rule on sub-partners", "long"), f("compliance", "Other compliance terms", "long"),
  ] },
  { id: "scoring", title: "How proposals are scored", about: "Published in the call, so every applicant is judged the same way. The weights add up to 100.", fields: [f("panel", "Who scores (at least two people)")], lists: [
    { id: "criteria", title: "Criteria", max: 12, addLabel: "Add a criterion", columns: [f("criterion", "Criterion", "text", req), f("weight", "Weight", "percent", req)] },
  ] },
  { id: "send", title: "What to send, and to whom", about: "The checklist a partner ticks off, and where it goes.", fields: [f("sendTo", "Send to (name)", "text", req), f("sendEmail", "Email", "email", req), f("copyTo", "Copy to", "email"), f("faq", "Questions and answers", "long"), f("notCommitment", "Closing note", "long")], lists: [
    { id: "checklist", title: "To send", max: 20, addLabel: "Add an item", columns: [f("item", "Item", "text", req)] },
  ] },
];

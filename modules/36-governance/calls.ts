/**
 * calls.ts
 *
 * What it does: a call for proposal (DECISIONS 515): drafted from an approved board mandate, with what the standing profile and the mandate already hold called into it, checked against the mandate, then issued with its own number and frozen.
 * Who calls it: actions.ts (the requests gov-call-*) and the screens. Depends on: forms.ts, calls-template.ts, profile.ts, types.ts. Pure.
 * Data flow: an approved mandate and the organisation's profile in; a draft call out. Then the draft and what was typed in; the checked call, or what stops it from being issued, out.
 *
 * Rules:
 * - Rule: a call is made only from an approved mandate, and stays tied to it.
 * - Rule: what is called in is a starting point: the brief, the country, the benefits, the ceiling, the shares, the dates and who to send to. The person then writes the call for its reader.
 * - Rule: a call cannot ask for more than its mandate allows: the ceiling is not above the mandate's amount, the share for support is not above the mandate's, the share for direct delivery is not below it, and the project dates are inside the mandate's period.
 * - Rule: the dates must run in order: questions, proposals in, decision, agreement, start, end, final reports.
 * - Rule: the instalment shares add up to 100, and so do the scoring weights. At least two criteria are needed, so a proposal is never judged on one thing.
 * - Rule: once issued a call is not changed. A correction is a new call. Only a draft can be removed.
 */

import { CALL } from "./calls-template.js";
import { addDaysTo, cleanForm, missingOf, num, type FormData, type Row } from "./forms.js";
import { contactFor } from "./profile.js";
import type { Call, Mandate, Profile, Stamp } from "./types.js";

export const CALL_WORDS: Record<Call["status"], string> = { draft: "Draft", issued: "Issued", closed: "Closed" };

// --- A draft, with everything already known called in ---
export function draftFromMandate(m: Mandate, profile: Profile, n: number, ref: string, who: Stamp): Call {
  const v = m.form.values;
  const to = contactFor(profile, "Main focal person");
  const lines: Row[] = (m.form.rows["benefits"] ?? []).map((b) => ({ ...(b["benefit"] ? { benefit: b["benefit"] } : {}), ...(b["unit"] ? { unit: b["unit"] } : {}), ...(b["target"] ? { target: b["target"] } : {}), ...(b["benchmark"] ? { benchmark: b["benchmark"] } : {}) }));
  const end = v["end"] ?? "";
  const values: Record<string, string> = {
    title: v["title"] ? `Call for proposal: ${v["title"]}` : "", why: v["purpose"] ?? "", where: [v["area"], v["country"]].filter(Boolean).join(", "), results: v["results"] ?? "",
    ceiling: v["amount"] ?? "", currency: v["currency"] ?? "", direct: v["direct"] ?? "", support: v["support"] ?? "", quotes: "3",
    start: v["start"] ?? "", end, finalBy: end ? addDaysTo(end, 42) : "", // six weeks after the end, as the strongest agreement in use asks
    applicants: v["route"]?.startsWith("Open") ? "Any registered organisation" : v["route"] ? "Named organisations only" : "", pack: "yes", incidentHours: "48", recordYears: "7",
    screening: "The UK consolidated list (OFSI), the UN Security Council consolidated list and the US OFAC list, for staff, suppliers and contractors.",
    subpartners: "No sub-partner without written consent and due diligence on it.",
    fx: "The amount of the agreement is fixed in its currency. A loss on exchange is the partner's. A gain is reported and used for more beneficiaries, with written approval.",
    sendTo: to?.["name"] ?? "", sendEmail: to?.["email"] ?? "",
    notCommitment: "This call is not a commitment to fund. Funding depends on approval, due diligence and a signed agreement.",
  };
  const rows: Record<string, Row[]> = {
    lines,
    instalments: [{ share: "70", condition: "On signature by both sides" }, { share: "30", condition: "On the interim update, accepted", note: "With the payment acknowledgement for the first instalment" }],
    reports: [{ report: "Payment acknowledgement note", when: "Within 5 working days of each payment" }, { report: "Interim update", when: "Half way through" }, { report: "Completion report (narrative)", when: "With the final reports" }, { report: "Financial report (budget against actual, with bills)", when: "With the final reports" }, { report: "Signed distribution lists", when: "With the final reports" }],
    criteria: [{ criterion: "Fit with the brief and the results wanted", weight: "25" }, { criterion: "Reach and cost per unit", weight: "25" }, { criterion: "Delivery plan, access and sourcing", weight: "20" }, { criterion: "Capacity, record and due diligence", weight: "20" }, { criterion: "Monitoring, feedback and safeguarding", weight: "10" }],
    checklist: ["Proposal and implementation plan", "Costed budget, each line priced separately", "Quotes for each main item", "Standing profile (due diligence pack)", "List of places"].map((item) => ({ item })),
  };
  return { id: `call${n}`, ref, mandateId: m.id, form: { values: Object.fromEntries(Object.entries(values).filter(([, x]) => x !== "")), rows }, status: "draft", made: who };
}

export function saveCall(c: Call, sent: unknown): { value: Call } | { error: string } {
  if (c.status !== "draft") return { error: "An issued call is not changed. Make a new call to correct it." };
  const r = cleanForm(CALL, c.form, sent);
  return "error" in r ? r : { value: { ...c, form: r.value } };
}

// --- What stops a call from being issued ---
const sum = (rows: Row[] | undefined, id: string): number => Math.round((rows ?? []).reduce((n, r) => n + (Number(r[id] ?? "") || 0), 0) * 100) / 100;
const ORDER: [string, string][] = [["questionsBy", "Questions by"], ["deadline", "Proposals in by"], ["decisionBy", "Decision by"], ["signBy", "Agreement signed by"], ["start", "Project starts"], ["end", "Project ends"], ["finalBy", "Final reports by"]];

export function callProblems(form: FormData, mandate: Mandate | undefined): string[] {
  const out = missingOf(CALL, form).map((x) => `Still needed: ${x}`);
  const v = form.values;
  const dated = ORDER.filter(([id]) => (v[id] ?? "") !== "");
  for (let i = 1; i < dated.length; i++) if ((v[dated[i]![0]] as string) < (v[dated[i - 1]![0]] as string)) out.push(`"${dated[i]![1]}" is before "${dated[i - 1]![1]}".`);
  if (num(form, "direct") + num(form, "support") > 100) out.push("The share for direct delivery and the share for support add up to more than 100.");
  const pay = form.rows["instalments"] ?? [], crit = form.rows["criteria"] ?? [];
  if (pay.length > 0 && sum(pay, "share") !== 100) out.push(`The instalments add up to ${sum(pay, "share")}, not 100.`);
  if (crit.length > 0 && sum(crit, "weight") !== 100) out.push(`The scoring weights add up to ${sum(crit, "weight")}, not 100.`);
  if (crit.length === 1) out.push("Give at least two scoring criteria.");
  if (!mandate || mandate.status !== "approved") { out.push("Its mandate is not approved."); return out; }
  const m = mandate.form;
  if (num(form, "ceiling") > num(m, "amount")) out.push(`The ceiling is above the ${m.values["amount"]} the mandate approved.`);
  if ((v["currency"] ?? "") !== "" && (m.values["currency"] ?? "") !== "" && v["currency"] !== m.values["currency"]) out.push(`The call is in ${v["currency"]} but the mandate is in ${m.values["currency"]}.`);
  if (v["support"] !== undefined && num(form, "support") > num(m, "support")) out.push(`Support and administration is above the ${m.values["support"]}% the mandate allows.`);
  if (v["direct"] !== undefined && num(form, "direct") < num(m, "direct")) out.push(`Direct delivery is below the ${m.values["direct"]}% the mandate asks for.`);
  if ((v["start"] ?? "") !== "" && (m.values["start"] ?? "") !== "" && (v["start"] as string) < (m.values["start"] as string)) out.push("The project starts before the mandate's earliest start.");
  if ((v["end"] ?? "") !== "" && (m.values["end"] ?? "") !== "" && (v["end"] as string) > (m.values["end"] as string)) out.push("The project ends after the mandate's latest end.");
  return out;
}

export function issueCall(c: Call, mandate: Mandate | undefined, who: Stamp): { value: Call } | { error: string } {
  if (c.status !== "draft") return { error: "Only a draft can be issued." };
  const problems = callProblems(c.form, mandate);
  if (problems.length > 0) return { error: `It cannot be issued yet. ${problems.slice(0, 4).join(" ")}${problems.length > 4 ? ` And ${problems.length - 4} more.` : ""}` };
  return { value: { ...c, status: "issued", issued: who } };
}
export function closeCall(c: Call, who: Stamp): { value: Call } | { error: string } {
  return c.status === "issued" ? { value: { ...c, status: "closed", closed: who } } : { error: "Only an issued call can be closed." };
}

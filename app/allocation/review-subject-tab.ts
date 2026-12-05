/**
 * review-subject-tab.ts
 *
 * What it does: the Beneficiary or Outcome tab of the review window (DECISIONS 360): who or what the gift funds, as a reviewer needs to check it before the donor is told. For a beneficiary: their details, with any that are missing said in words. For an outcome: what it is, who delivers it, and what the donor report will say about it. Both with their history.
 * Who calls it: app/allocation/progress-window.ts. Depends on: the register and allocation data in the View, the report fields (modules/22-templates/report-fields.ts), the timeline card, esc. Pure: a View and a gift key in, HTML out.
 * Data flow: everything comes from the data the screens already hold. Nothing here changes anything.
 *
 * Rules:
 * - Rule: a detail that is missing is said so in words ("Not recorded"), never left blank, so the reviewer sees the gap.
 * - Rule (privacy): a beneficiary's own details are shown to staff only, and never a national ID number itself: only whether one is recorded.
 * - Rule: OUTCOMES does not keep the details of an outcome yet, so the tab says what the donor report will use and that it is checked against what the partner sent. It does not pretend to hold values it does not.
 */

import { itemRulesOf } from "../../modules/07-beneficiaries/enrolments";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { reportFieldsOf } from "../../modules/22-templates/report-fields";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";
import { timelineCard } from "../timeline/timeline-card";

const row = (label: string, value: string): string => `<div class="f"><span>${esc(label)}</span><div>${value || '<span class="muted">Not recorded</span>'}</div></div>`;
const ageOf = (dob: string, today: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return "";
  const y = Number(today.slice(0, 4)) - Number(dob.slice(0, 4)) - (today.slice(5) < dob.slice(5) ? 1 : 0);
  return y >= 0 ? `${y} years old` : "";
};

// What the gift funds: "beneficiary", "outcome" or "" when it is not allocated.
export function subjectKind(v: View, key: string): "beneficiary" | "outcome" | "" {
  const held = (v.allocations?.records ?? []).filter((r) => r.key === key && r.to === undefined);
  return held.some((r) => r.kind === "beneficiary") ? "beneficiary" : held.some((r) => r.kind === "outcome") ? "outcome" : "";
}

export function reviewSubjectHtml(v: View, key: string, itemName: string, partner: string): string {
  const held = (v.allocations?.records ?? []).filter((r) => r.key === key && r.to === undefined);
  const today = v.today ?? new Date().toISOString().slice(0, 10);
  const people = held.filter((r) => r.kind === "beneficiary").map((r) => {
    const e = (v.enrolments?.records ?? []).find((x) => x.id === r.enrolmentId);
    return (v.beneficiaries?.records ?? []).find((b) => b.id === e?.beneficiaryId);
  }).filter((b): b is NonNullable<typeof b> => b !== undefined);
  if (people.length > 0) {
    return people.map((b) => `<section class="gw-card"><h3>${esc(b.name)} <span class="muted">${esc(b.id)}</span></h3><div class="fgrid two">
        ${row("Date of birth", b.dob ? `${esc(shortDate(b.dob))} <span class="muted">${esc(ageOf(b.dob, today))}</span>` : "")}
        ${row("Gender", esc(b.gender ?? ""))}
        ${row("Guardian", b.guardian ? `${esc(b.guardian)}${b.guardianRelation ? ` <span class="muted">${esc(b.guardianRelation)}</span>` : ""}` : "")}
        ${row("Area", esc(b.area))}
        ${row("Place of birth", esc(b.placeOfBirth ?? ""))}
        ${row("National ID", b.idNumber ? "Recorded" : "")}
        ${row("Father and mother", esc([b.fatherStatus ? `Father ${b.fatherStatus}` : "", b.motherStatus ? `Mother ${b.motherStatus}` : ""].filter(Boolean).join(", ")))}
        ${row("Admission", esc(`${b.eligibility ?? ""}${b.eligibilityNote ? `: ${b.eligibilityNote}` : ""}`))}
        ${row("Notes", esc(b.notes))}
      </div></section>${timelineCard(v, "beneficiary", b.id)}`).join("");
  }
  const outs = held.filter((r) => r.kind === "outcome");
  if (outs.length > 0) {
    const rules = itemRulesOf(v.itemKinds ?? {}, (v.kindFeatures ?? {}) as SavedFeatures, outs[0]?.itemId ?? "", itemName);
    const fields = reportFieldsOf(v.outcomeTypes ?? [], (v.kindFeatures ?? {}) as SavedFeatures).map((f) => f.label);
    return outs.map((r) => `<section class="gw-card"><h3>${esc(r.outcomeRef.startsWith("NEW:") ? "Outcome not made yet" : r.outcomeRef)} <span class="muted">${esc(rules?.kindLabel ?? "")}</span></h3><div class="fgrid two">
        ${row("What it is", esc(itemName))}
        ${row("Delivered by", esc(partner))}
        ${row("Funded", r.pooled ? "Together with other gifts: one piece of work" : `${r.parts} part${r.parts === 1 ? "" : "s"} of the gift`)}
        ${row("Started", esc(shortDate(r.at)))}
      </div>
      <p class="muted">AMAL Platform does not keep an outcome's own details yet. Check what the partner sent${fields.length ? ` against what the donor report asks for: ${esc(fields.join(", "))}` : ""}. If it is not enough, reject the work and say what is missing.</p></section>${r.outcomeRef.startsWith("NEW:") ? "" : timelineCard(v, "outcome", r.outcomeRef)}`).join("");
  }
  return `<section class="gw-card"><h3>Nothing to check</h3><p class="muted">This gift is not allocated to a beneficiary or an outcome.</p></section>`;
}

/**
 * assessment-html.ts
 *
 * What it does: draws the governance assessment (DECISIONS 515): the result (score, tier, each pillar as a bar, and what to improve by urgency) and the questions of the five pillars, each answered Yes, No or Unable to say.
 * Who calls it: the Profile page (an organisation about itself) and the due diligence file window (a reviewer about another organisation). Depends on: modules/36-governance/assessment.ts. Pure: the answers in, HTML out.
 * Data flow: a press on an answer is handled by governance-events.ts (data-gov="answer", data-q, data-a, data-file), which saves it at once.
 *
 * Rules:
 * - Rule: an answer is three real buttons with aria-pressed, never colour alone; the chosen one says so to a screen reader.
 * - Rule: the score is "so far" until every question is answered; only then is a tier shown.
 */

import { assess, PILLARS, TIERS, URGENCY_WORDS, type Answer, type Answers, type Assessed } from "../../modules/36-governance/assessment";
import { esc } from "../shared/pages";

const WORDS: Record<Answer, string> = { yes: "Yes", no: "No", unable: "Unable to say" };

export function resultHtml(a: Assessed): string {
  const tier = a.tier ? TIERS[a.tier] : null;
  const head = `<div class="gv-score t${a.tier ?? 0}" role="img" aria-label="Score ${a.score} out of 100${tier ? `, ${tier.label}` : ", so far"}"><b>${a.score}</b><span>${tier ? `Tier ${a.tier}` : "so far"}</span></div>`;
  const words = tier ? `<div><b>${esc(tier.label)}</b><p class="muted">${esc(tier.means)}</p></div>` : `<div><b>${a.answered} of ${a.total} answered</b><p class="muted">A tier is given once every question is answered.</p></div>`;
  const bars = a.pillars.map((p) => `<div class="gv-pillar"><span>${esc(p.name)}</span><span class="gv-bar" role="img" aria-label="${p.pct} percent"><i style="width:${p.pct}%"></i></span><b>${p.pct}%</b></div>`).join("");
  const plan = a.gaps.length === 0 ? "" : `<div class="gv-plan"><div class="gv-plan-title">What to improve</div>${([1, 2, 3] as const).map((u) => { const mine = a.gaps.filter((g) => g.urgency === u); return mine.length === 0 ? "" : `<div class="gv-plan-when">${URGENCY_WORDS[u]}</div><ul>${mine.map((g) => `<li><b>${esc(g.title)}.</b> ${esc(g.fix)}</li>`).join("")}</ul>`; }).join("")}</div>`;
  return `<div class="gv-result"><div class="gv-result-top">${head}${words}</div><div class="gv-pillars">${bars}</div>${plan}</div>`;
}

export function questionsHtml(answers: Answers, file: string, frozen = false): string {
  const btn = (q: string, a: Answer, on: boolean): string => `<button type="button" class="${on ? "on" : ""}" aria-pressed="${on}" data-gov="answer" data-q="${q}" data-a="${on ? "" : a}" data-file="${esc(file)}"${frozen ? " disabled" : ""}>${WORDS[a]}</button>`;
  return PILLARS.map((p, n) => `<details class="gv-pill"${n === 0 ? " open" : ""}><summary><b>${n + 1}. ${esc(p.name)}</b> <span class="muted">${esc(p.about)}</span></summary>
    ${p.gates.map((g) => `<fieldset class="gv-gate"><legend>${esc(g.title)}</legend>${g.questions.map((q) => `<div class="gv-q"><span id="gq-${file}-${q.id}">${esc(q.text)}</span><span class="seg gv-ans" role="group" aria-labelledby="gq-${file}-${q.id}">${(["yes", "no", "unable"] as const).map((a) => btn(q.id, a, answers[q.id] === a)).join("")}</span></div>`).join("")}</fieldset>`).join("")}</details>`).join("");
}

// The whole assessment: the result, then the questions.
export const assessmentHtml = (answers: Answers, file: string, frozen = false): string => `<div class="gv-assess" data-gov-assess="${esc(file)}">${resultHtml(assess(answers))}${questionsHtml(answers, file, frozen)}</div>`;

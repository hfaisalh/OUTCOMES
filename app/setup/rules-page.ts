/**
 * rules-page.ts
 *
 * What it does: draws the Rules page (DECISIONS 283, 325): the rules OUTCOMES follows from a gift's payment to its report, in the order a gift travels, in plain English with the numbers now in use, and beside each group the settings that can be changed. It makes it obvious on what rules auto assign, auto allocate, review and reporting work, and what is not automatic yet.
 * Who calls it: app/main.ts. Depends on: the rule list (modules/16-rules/rules.ts), the controls beside each group (app/setup/rules-settings.ts), and esc and View from pages.ts. Pure: it takes a View and returns HTML.
 * Data flow: the settings use the same data attributes as the Workflows, Benefits and Gifts screens, so the one change handler serves them all and there is a single place where each rule is changed.
 * UX: an at-a-glance strip first, then a list of the groups on the left (it stays in view on a wide screen) and the groups on the right, each as a numbered step with its rules in one reading column and its settings in a tinted panel beside them (below them on a phone); each rule names the decision it comes from, so a developer can find it.
 */

import { introHtml } from "../shared/intro";
import { normaliseSteps } from "../../modules/09-allocation/order";
import { automationRules, type RuleSection } from "../../modules/16-rules/rules";
import { confirmDaysOf, flagOf, assignOf, reportLoopOf, unitModeOf } from "../../modules/02-project-rules/workflows";
import { allocateSettings, assignSettings, automaticSettings, confirmSettings, DEFAULT_GRACE, DEFAULT_RENEWAL, deliverySettings, lifecycleSettings, payRuleSettings, releaseSettings, reportingSettings, timingSettings, waitingSettings } from "./rules-settings";
import { esc, type View } from "../shared/pages";

// What the system does not do by itself yet, so nobody expects it to. Each is a candidate for a rule of its own.
const NOT_YET = [
  "Messages to donors (a partner confirmed, a report, a request for feedback): these need the CRM's outgoing channel. Partners are already told in their own inbox.",
  "Choosing a time of day for the daily run: it runs once a day, after the CRM pick-up, and the hosting plan allows no more often.",
  "Telling a partner by email or text when a message arrives: today it waits behind the bell on the partner's screen.",
  "Reminding a manager when a release or an agreement has waited a long time for an answer: it waits in its list.",
  "Telling a sponsor that their beneficiary changed, or reminding them to renew before a plan ends: it needs the donor report and the CRM's outgoing channel. The history is kept for it.",
  "Checking a partner's extra costs against an agreement, or paying anything: Amal Platform does not manage money. Finance stays in Salesforce and QuickBooks.",
];

// --- At a glance ---
function glance(v: View): string {
  const fws = v.frameworks ?? [];
  const n = fws.length;
  const days = fws.map((f) => confirmDaysOf(f));
  const tile = (value: string, label: string, to: string): string => `<button type="button" class="metric ru-tile" data-ru-section="${to}"><b>${esc(value)}</b><span>${esc(label)}</span></button>`;
  return `<div class="metrics ru-glance">${tile(`${fws.filter((f) => assignOf(f, undefined) === "auto").length} of ${n}`, "workflows assign by themselves", "assign")}
    ${tile(n === 0 ? "None" : Math.min(...days) === Math.max(...days) ? `${days[0]} days` : `${Math.min(...days)} to ${Math.max(...days)} days`, "for a partner to confirm", "confirm")}
    ${tile(`${v.graceDays ?? DEFAULT_GRACE} days`, "before a missed payment releases a place", "release")}
    ${tile(`${fws.filter((f) => flagOf(f, "approve")).length} of ${n}`, "workflows have the organisation review the work", "delivery")}
    ${tile(String(fws.filter((f) => reportLoopOf(f) !== null && unitModeOf(f) !== "once").length), "workflows repeat their report", "reporting")}</div>`;
}

// --- A group: its number, its rules, and its settings beside it ---
// A group whose settings are a table of workflows gets the settings under its rules, across the full width.
const WIDE: RuleSection["id"][] = ["assign", "delivery", "reporting", "automatic"];
function section(s: RuleSection, n: number, side: string): string {
  return `<section class="card ru-card${WIDE.includes(s.id) ? " ru-wide" : ""}" id="ru-${s.id}" aria-labelledby="ru-h-${s.id}"><div class="ru-grid"><div class="ru-main"><div class="ru-head"><span class="ru-num" aria-hidden="true">${n}</span><div><h2 id="ru-h-${s.id}">${esc(s.title)}</h2><p class="muted">${esc(s.intro)}</p></div></div>
    <p class="ru-code muted">Applied in ${s.code.map((c) => `<code>${esc(c)}</code>`).join(", ")}</p><ol class="ru-rules">${s.rules.map((r) => `<li>${esc(r.text)} <span class="ru-src">${esc(r.decision)}</span></li>`).join("")}</ol></div>
    <div class="ru-side"><div class="ru-side-h">You can change</div>${side}</div></div></section>`;
}

// The group of rules shown (DECISIONS 424). Lives only in the browser.
export const rulesUi = { section: "" };
// Rule: the listener is added only where there is a page, so the tests can import this file.
(globalThis as { document?: Document }).document?.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-ru-section]") as HTMLElement | null;
  if (!b) return;
  rulesUi.section = b.dataset.ruSection ?? "";
  void import("../shell").then(({ shell }) => shell.draw());
});

export function rulesPage(v: View): string {
  const sections = automationRules({ graceDays: v.graceDays ?? DEFAULT_GRACE, renewalDays: v.renewalDays ?? DEFAULT_RENEWAL, requireRef: v.requireRef === true, payRules: v.payRules, steps: v.allocationSteps ?? normaliseSteps(undefined) });
  const side: Record<RuleSection["id"], string> = {
    reading: payRuleSettings(v), assign: assignSettings(v), confirm: confirmSettings(), allocate: allocateSettings(v), waiting: waitingSettings(v), release: releaseSettings(v), agreements: "", register: "", access: "", costs: "", lifecycle: lifecycleSettings(v),
    delivery: deliverySettings(v), reporting: reportingSettings(v), timing: timingSettings(v), automatic: automaticSettings(v),
  };
  // Rule (DECISIONS 424): one group of rules is shown at a time, chosen in the index, so the page is short; the first group opens by default.
  const all = rulesUi.section === "all"; // every group at once, to read or print the whole set
  const chosen = sections.some((s) => s.id === rulesUi.section) || rulesUi.section === "notyet" ? rulesUi.section : all ? "" : sections[0]?.id ?? "";
  const navItem = (id: string, num: string, title: string, off = false) => `<li><button type="button" class="${id === chosen ? "on" : ""}" data-ru-section="${id}" aria-current="${id === chosen}"><span class="ru-num sm${off ? " off" : ""}" aria-hidden="true">${num}</span>${esc(title)}</button></li>`;
  const nav = `<nav class="ru-nav" aria-label="Groups of rules"><ol>${sections.map((s, i) => navItem(s.id, String(i + 1), s.title)).join("")}${navItem("notyet", "!", "Not automatic yet", true)}${navItem("all", "=", "Every group at once")}</ol></nav>`;
  return `<h1>Rules</h1>
    ${introHtml(`The rules Amal Platform follows, from a gift's payment to its report, in the order a gift travels. Each line says where it comes from. What can be changed has its control beside it; the rest is how the system is built, and changing it is a job for the developers.`)}
    ${v.message ? `<div class="note" role="status">${esc(v.message)}</div>` : ""}
    ${glance(v)}
    <div class="ru-layout">${nav}<div class="ru-stack">${sections.map((s, i) => (all || s.id === chosen ? section(s, i + 1, side[s.id]) : "")).join("")}
      ${!all && chosen !== "notyet" ? "" : `<section class="card ru-card ru-notyet" id="ru-notyet" aria-labelledby="ru-h-notyet"><div class="ru-head"><span class="ru-num off" aria-hidden="true">!</span><div><h2 id="ru-h-notyet">Not automatic yet</h2><p class="muted">These are done by a person, or not at all, today. Say which you want as a rule and it joins the list above.</p></div></div><ul class="ru-rules">${NOT_YET.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>`}</div></div>`;
}

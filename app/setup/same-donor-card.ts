/**
 * same-donor-card.ts
 *
 * What it does: the "Is this the same donor?" card of Needs attention, and the answered list with its Undo (DECISIONS 403).
 * Who calls it: attention-page.ts. Depends on: the match rules and the page helpers. Pure: it takes a View and returns HTML.
 * Data flow: the saved suggestions and the gifts in; HTML out. The buttons are handled in app/events/donor-events.ts.
 *
 * Rules:
 * - Rule: a group's button answers only the donors listed under it (their numbers are on the button).
 * - Rule: only the group where an order number and the very same name agree has a group button. The others are answered one at a time.
 */

import { isStrong, type DonorMatch } from "../../modules/28-salesforce-import/donor-match";
import { chipRow } from "../shared/chips";
import { esc, type View } from "../shared/pages";

const NAME_WORDS = { same: "same name", part: "part of the name the same", different: "different name", unknown: "CRM name not known" } as const;

export function evidence(m: DonorMatch): string {
  const orders = [m.orders ? `${m.orders} shared order${m.orders === 1 ? "" : "s"}` : "", m.oldOrders ? `${m.oldOrders} on the old website` : ""].filter(Boolean).join(", ");
  return [orders || "No shared order number", NAME_WORDS[m.name], m.others ? `orders also point to ${m.others} other CRM donor${m.others === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
}

// What each side has in OUTCOMES, so the person can see what would come together.
function holds(v: View, mine: (w: View["workOrders"][number]) => boolean): string {
  const list = v.workOrders.filter(mine);
  const items = [...new Set(list.map((w) => w.itemName))];
  return list.length === 0 ? "No gifts in OUTCOMES" : `${list.length} gift${list.length === 1 ? "" : "s"}: ${items.slice(0, 2).join(", ")}${items.length > 2 ? ` and ${items.length - 2} more` : ""}`;
}

const person = (label: string, name: string, no: string, gifts: string): string =>
  `<div class="cq-side"><span class="muted">${label} ${esc(no)}</span><b>${esc(name || "Name not known")}</b><span class="muted">${esc(gifts)}</span></div>`;

const button = (m: DonorMatch, answer: "same" | "different" | "undo", words: string): string =>
  `<button${answer === "same" ? ' class="primary"' : ""} data-donor-answer="${answer}" data-no="${esc(m.donorNo)}" data-crm="${esc(m.crmId)}" aria-label="${words}: ${esc(m.sfName)}, Salesforce ${esc(m.donorNo)}">${words}</button>`;

const row = (v: View, m: DonorMatch): string => `<li class="dq-row">
  ${person("Salesforce", m.sfName, m.donorNo, holds(v, (w) => w.supporterId === `SF-${m.donorNo}`))}
  ${person("CRM", m.crmName, m.crmId, holds(v, (w) => !w.source && w.supporterId === m.crmId))}
  <div class="cq-answer">${button(m, "same", "Same donor")} ${button(m, "different", "Different people")}</div>
  <p class="dq-why muted">${esc(evidence(m))}</p></li>`;

function group(v: View, title: string, hint: string, list: DonorMatch[], bulk: boolean): string {
  if (list.length === 0) return "";
  const pairs = esc(JSON.stringify(list.map((m) => [m.donorNo, m.crmId])));
  return `<section class="cq-group"><div class="cq-head"><div><h3>${title} <span class="pill">${list.length}</span></h3><p class="muted">${hint}</p></div>
    ${bulk && list.length > 1 ? `<button data-donor-all="${pairs}">Same donor for these ${list.length}</button>` : ""}</div><ul class="cq-list">${list.map((m) => row(v, m)).join("")}</ul></section>`;
}

export const openDonors = (v: View): DonorMatch[] => (v.donorMatches ?? []).filter((m) => !m.answer);

export function sameDonorCard(v: View): string {
  const open = openDonors(v);
  if (open.length === 0) return "";
  // Gifts on both sides: the same person is really held twice, so these matter most.
  const both = (m: DonorMatch): boolean => v.workOrders.some((w) => w.supporterId === `SF-${m.donorNo}`) && v.workOrders.some((w) => !w.source && w.supporterId === m.crmId);
  const tabs: [string, string, DonorMatch[]][] = [["all", "All", open], ["both", "Gifts on both sides", open.filter(both)], ["strong", "Order and name agree", open.filter(isStrong)], ["check", "Check these", open.filter((m) => !isStrong(m))]];
  const tab = v.donorTab ?? "all";
  const shown = tabs.find(([id]) => id === tab)?.[2] ?? open;
  return `<div class="card cq"><h2>Is this the same donor?</h2>
    <p class="muted">A donor in Salesforce may be a donor in the CRM. Same donor moves their Salesforce gifts to the CRM donor. You can undo any answer below.</p>
    ${chipRow("data-donor-tab", "Which donors", tabs.map(([id, label, list]) => ({ id, label, count: list.length })), tab)}
    ${shown.length === 0 ? `<div class="empty">None of these.</div>` : ""}
    ${group(v, "Order number and name agree", "The safest ones. Look down the list before answering them together.", shown.filter(isStrong), true)}
    ${group(v, "Check these", "The name differs or is only partly the same, there is no shared order, or the orders point to more than one donor. Check in the CRM and Salesforce.", shown.filter((m) => !isStrong(m)), false)}</div>`;
}

export function answeredDonors(v: View): string {
  const done = (v.donorMatches ?? []).filter((m) => m.answer).sort((a, b) => (b.answeredAt ?? "").localeCompare(a.answeredAt ?? ""));
  if (done.length === 0) return "";
  const rows = done.map((m) => `<li class="attn-row"><div class="attn-text"><b>${esc(m.sfName)}</b><div class="muted">${m.answer === "same" ? "Same donor" : "Different people"}: Salesforce ${esc(m.donorNo)}, CRM ${esc(m.crmId)} (${esc(m.crmName)})</div></div><div class="attn-action">${button(m, "undo", "Undo")}</div></li>`).join("");
  return `<details data-attn-open="donors"${(v.openAttn ?? []).includes("donors") ? " open" : ""}><summary>Donor answers (${done.length})</summary><ul class="attn-list">${rows}</ul></details>`;
}

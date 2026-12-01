/**
 * attention-page.ts
 *
 * What it does: draws Needs attention (Module 4): everything that needs a person, in one list. Questions about a plan carried on have their own card, grouped by whether the amount stayed the same, with one button to answer a whole group (DECISIONS 398).
 * Who calls it: app/draw/page-body.ts and the tests. Depends on: the attention items (modules/04-triage/triage.ts), the gift list helpers (app/shared/pages.ts) and the money and date formats. Pure: it takes a View and returns HTML.
 * Data flow: a click is handled in app/events/page-clicks.ts; the page is then drawn again from the new records.
 */

import type { AttentionItem } from "../../modules/04-triage/triage";
import { money } from "../gifts/gift-money";
import { shortDate } from "../shared/dates";
import { chipRow } from "../shared/chips";
import { answeredDonors, openDonors, sameDonorCard } from "./same-donor-card";
import { esc, listBase, listBlock, workflowPicker, type View } from "../shared/pages";

type Question = NonNullable<AttentionItem["continuation"]>;

// --- "Is this the same sponsorship?" ---
const answer = (q: Question, a: "yes" | "no"): string =>
  `<button${a === "yes" ? ' class="primary"' : ""} data-cont="${a}" data-old="${esc(q.oldSub)}" data-new="${esc(q.newSub)}" aria-label="${a === "yes" ? "Yes, it carries on" : "No, a new gift"}: ${esc(q.name)}, ${esc(q.item)}">${a === "yes" ? "Yes, it carries on" : "No, a new gift"}</button>`;

const side = (label: string, amount: number, currency: string, when: string, date: string): string =>
  `<div class="cq-side"><span class="muted">${label}</span><b>${esc(money(amount, currency))}</b><span class="muted">${when} ${esc(shortDate(date))}</span></div>`;

const row = (q: Question): string => `<li class="cq-row"><div class="cq-who"><b>${esc(q.name)}</b><span class="muted">${esc(q.item)}</span></div>
  ${side("Earlier plan", q.oldAmount, q.currency, "due", q.expected)}<span class="cq-arrow" aria-hidden="true">&rarr;</span>${side("New plan", q.newAmount, q.currency, "first paid", q.newFirstPaid)}
  <div class="cq-answer">${answer(q, "yes")} ${answer(q, "no")}</div></li>`;

// Rule: the button for a whole group answers only the questions listed under it (their IDs are on the button), never ones that appear afterwards.
function group(title: string, hint: string, list: Question[], bulk: boolean): string {
  if (list.length === 0) return "";
  const pairs = esc(JSON.stringify(list.map((q) => [q.oldSub, q.newSub])));
  return `<section class="cq-group"><div class="cq-head"><div><h3>${title} <span class="pill">${list.length}</span></h3><p class="muted">${hint}</p></div>
    ${bulk && list.length > 1 ? `<button data-cont-all="${pairs}">Yes to these ${list.length}</button>` : ""}</div><ul class="cq-list">${list.map(row).join("")}</ul></section>`;
}

function questionsCard(items: AttentionItem[]): string {
  const questions = items.flatMap((i) => (i.continuation ? [i.continuation] : []));
  if (questions.length === 0) return "";
  const same = questions.filter((q) => q.oldAmount === q.newAmount);
  const differs = questions.filter((q) => q.oldAmount !== q.newAmount);
  return `<div class="card cq"><h2>Is this the same sponsorship?</h2>
    <p class="muted">A payment did not come and the same donor started a similar plan. Yes keeps the beneficiary and partner with the new plan. Until you answer, the place is kept and the new plan is given none. Answering can bring up a further question.</p>
    ${group("Same amount", "Usually a changed bank mandate or card.", same, true)}${group("Different amount", "Check the payment history before answering. These are answered one at a time.", differs, false)}</div>`;
}

// --- Everything else ---
function entry(v: View, i: AttentionItem): string {
  const was = i.was || i.now ? `<p><b>Saved:</b> ${esc(i.was ?? "")}<br><b>CRM now:</b> ${esc(i.now ?? "")}</p>` : "";
  const base = listBase(v, `a:${i.id}`);
  const open = (v.openAttn ?? []).includes(i.id);
  const jump = [
    i.itemId !== undefined && i.kind === "unrouted" ? `<button data-view-item="${esc(i.itemId)}">Show in Gifts</button>` : "",
    i.workOrderKey !== undefined ? `<button data-view-key="${esc(i.workOrderKey)}">Show in Gifts</button>` : "",
  ].join("");
  // Under an entry: the lines it is about, with the same filter boxes and bulk exclude or restore as the Work orders page (DECISIONS 48, 49).
  const lines = base.length === 0 ? (was ? `<div>${was}</div>` : "") : `<details data-attn-open="${esc(i.id)}"${open ? " open" : ""}><summary>Show the lines (${base.length})</summary>${was}<div data-lazy="${esc(`a:${i.id}`)}">${open ? listBlock(v, `a:${i.id}`) : ""}</div>${jump ? `<div class="actions">${jump}</div>` : ""}</details>`;
  const action = i.page !== undefined ? `<button class="primary" data-page="${esc(i.page)}">Open Communications</button>` : i.kind === "unrouted" && i.itemId !== undefined ? workflowPicker(v, i.itemId)
    : !v.live ? "" : i.status === "open" ? `<button data-attn="${esc(i.id)}" data-attn-action="review">Mark reviewed</button>` : `<button data-attn="${esc(i.id)}" data-attn-action="reopen">Reopen</button>`;
  return `<li class="attn-row"><div class="attn-text"><b>${esc(i.title)}</b><div class="muted">${esc(i.detail)}</div>${i.note ? `<div class="muted">Note: ${esc(i.note)}</div>` : ""}${lines}</div><div class="attn-action">${action}</div></li>`;
}

export function attentionPage(v: View): string {
  const items = v.attention ?? [];
  const open = items.filter((i) => i.status === "open");
  const done = items.filter((i) => i.status === "reviewed");
  const rest = open.filter((i) => !i.continuation);
  const questions = open.length - rest.length;
  const donors = openDonors(v).length;
  const answered = answeredDonors(v);
  const unsorted = open.filter((i) => i.kind === "unrouted");
  const other = rest.filter((i) => i.kind !== "unrouted");
  const reviewed = done.length + (v.donorMatches ?? []).filter((m) => m.answer).length;
  const tab = v.attnTab ?? "all";
  const shows = (id: string): boolean => tab === "all" || tab === id;
  const chips = chipRow("data-attn-tab", "Show", [{ id: "all", label: "All open", count: open.length + donors }, { id: "donors", label: "Same donor", count: donors }, { id: "sponsorship", label: "Sponsorship", count: questions }, { id: "items", label: "Items to sort", count: unsorted.length }, { id: "other", label: "Other", count: other.length }, { id: "reviewed", label: "Reviewed", count: reviewed }], tab);
  const middle = tab === "items" ? unsorted : tab === "other" ? other : rest;
  const list = (l: AttentionItem[]): string => `<ul class="attn-list">${l.map((i) => entry(v, i)).join("")}</ul>`;
  return `
    <h1>Needs attention</h1>
    <p class="sub">Everything that needs a person, in one list. Nothing here is changed automatically. An item waiting for a category clears itself when you choose one.</p>
    ${v.message ? `<div class="note" role="status">${esc(v.message)}</div>` : ""}
    ${chips}
    ${shows("donors") ? sameDonorCard(v) : ""}
    ${shows("sponsorship") ? questionsCard(open) : ""}
    ${open.length === 0 && donors === 0 && tab === "all" ? `<div class="card"><h2>Open</h2><div class="empty">All clear. Nothing needs a person right now. Anything that does will appear here.</div></div>` : ""}
    ${(tab === "all" || tab === "items" || tab === "other") && middle.length ? `<div class="card"><h2>${tab === "all" && (questions || donors) ? "Everything else" : "Open"}</h2>${list(middle)}</div>` : ""}
    ${shows("reviewed") && (done.length || answered) ? `<div class="card"><h2>Reviewed</h2>${done.length ? list(done) : ""}${answered}</div>` : ""}
    ${tab !== "all" && ({ donors, sponsorship: questions, items: unsorted.length, other: other.length, reviewed } as Record<string, number>)[tab] === 0 ? `<div class="card"><div class="empty">Nothing here.<br><button type="button" data-attn-tab="all">Show all open</button></div></div>` : ""}`;
}

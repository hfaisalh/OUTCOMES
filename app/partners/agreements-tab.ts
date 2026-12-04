/**
 * agreements-tab.ts
 *
 * What it does: the Agreements tab of the partner window (DECISIONS 343). The partner's agreements library: every agreement with its dates, status and rates, a form to make a new one (a new price is a new agreement), and the buttons to correct a draft, send it to the partner, or take it back. It also reads the form back.
 * Who calls it: app/partners/partner-window.ts draws it, and app/main.ts handles the buttons (data-agr) and sends agr-create, agr-edit, agr-send, agr-withdraw and agr-remove. Depends on: modules/19-agreements/agreements.ts (the rules and status words) and esc and View from app/shared/pages.ts.
 * Data flow: the server sends the library in `agreements`. Nothing here decides anything: the server checks every request again.
 */

import { diffRates, STATUS_LABEL, statusOf, type Agreement, type Rate } from "../../modules/19-agreements/agreements";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";

const money = (n: number): string => n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PILL: Record<string, string> = { active: "ready", "awaiting-partner": "unrouted", scheduled: "blue", ended: "muted", declined: "review", draft: "muted" };


// What differs from the agreement being revised, in plain words, so a missed benefit or a wrong price is seen before saving (DECISIONS 344).
export function diffHtml(base: Rate[], rates: Rate[], name: (id: string) => string): string {
  const d = diffRates(base, rates);
  const money = (n: number): string => n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const line = (cls: string, text: string): string => `<li class="${cls}">${text}</li>`;
  const items = [
    ...d.changed.map((c) => line("chg", `<b>${esc(name(c.itemId))}</b>: ${esc(c.currency)} ${money(c.from)} to ${money(c.to)}`)),
    ...d.added.map((id) => line("add", `<b>${esc(name(id))}</b>: added`)),
    ...d.dropped.map((id) => line("drop", `<b>${esc(name(id))}</b>: left out, so it has no rate from the start date`)),
  ].join("");
  const same = d.unchanged.length ? `<p class="muted">${d.unchanged.length} unchanged: ${d.unchanged.map((id) => esc(name(id))).join(", ")}.</p>` : "";
  return `${items ? `<ul class="ag-diff">${items}</ul>` : '<p class="muted">Nothing is different yet.</p>'}${same}`;
}

// --- The form ---
export interface AgreementDraft { from: string; note: string; rates: Rate[]; revises?: string; dropOk?: boolean }

function formHtml(v: View, partnerId: string, benefits: { id: string; name: string }[], editing: string, draft: AgreementDraft, error: string, base: Agreement | undefined): string {
  const nameOf = (id: string): string => benefits.find((b) => b.id === id)?.name ?? id;
  const dropped = base ? diffRates(base.rates, draft.rates).dropped : [];
  const byItem = new Map(draft.rates.map((r) => [r.itemId, r]));
  const rows = benefits.map((b) => {
    const r = byItem.get(b.id);
    return `<tr><td><label class="tick"><input type="checkbox" class="ag-inc" value="${esc(b.id)}"${r ? " checked" : ""}> ${esc(b.name)}</label></td>
      <td class="num"><input type="number" class="ag-rate" data-item="${esc(b.id)}" min="0" step="0.01" value="${r ? r.rate : ""}" aria-label="Rate per unit for ${esc(b.name)}"></td>
      <td><input class="ag-cur" data-currency autocomplete="off" data-item="${esc(b.id)}" value="${esc(r?.currency ?? "GBP")}" maxlength="3" size="4" aria-label="Currency for ${esc(b.name)}"></td>
      <td class="c"><input type="checkbox" class="ag-all" data-item="${esc(b.id)}"${r?.inclusive !== false ? " checked" : ""} aria-label="All inclusive for ${esc(b.name)}"></td>
      <td><input class="ag-note" data-item="${esc(b.id)}" value="${esc(r?.note ?? "")}" aria-label="Note for ${esc(b.name)}"></td></tr>`;
  }).join("");
  return `<section class="card ag-form" data-base="${esc(JSON.stringify(base?.rates ?? []))}" data-base-id="${esc(base?.id ?? "")}"><h3>${editing === "new" ? (base ? `New version of ${esc(base.id)}` : "New agreement") : `Correct ${esc(editing)}`}</h3>
    <p class="muted">${base ? `Every rate of ${esc(base.id)} is here, ready to change. Change what is different and set the day it starts.` : "Set the day it starts and the rate for each benefit."} When the partner approves it, the one before ends the day before this one starts, and stays in the library.</p>
    ${error ? `<div class="note" role="alert">${esc(error)}</div>` : ""}
    <label class="pf-field"><span>Starts on</span><input type="date" id="ag-from" value="${esc(draft.from)}"></label>
    ${benefits.length ? `<div class="tablewrap"><table><thead><tr><th>Benefit</th><th class="num">Rate per unit</th><th>Currency</th><th class="c">All inclusive</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">This partner has no benefit yet. Add benefits on its Profile tab first.</div>'}
    <div id="ag-diff" class="ag-diffbox" aria-live="polite">${base ? `<h4>What is different from ${esc(base.id)}</h4>${diffHtml(base.rates, draft.rates, nameOf)}` : ""}</div>
    <label class="tick ag-dropok"${dropped.length ? "" : " hidden"}><input type="checkbox" id="ag-dropok"${draft.dropOk ? " checked" : ""}> I confirm that the benefits left out have no rate from the start date</label>
    <label class="pf-field wide"><span>Note to the partner (optional)</span><textarea id="ag-note-all" rows="2">${esc(draft.note)}</textarea></label>
    <div class="actions"><button type="button" class="primary" data-agr="save" data-id="${esc(editing)}" data-partner="${esc(partnerId)}">Save as a draft</button> <button type="button" data-agr="cancel">Cancel</button></div></section>`;
}

// Reads the form back as the request the server expects.
export function readAgreementForm(root: ParentNode): AgreementDraft {
  const field = (cls: string, item: string): HTMLInputElement | null => root.querySelector(`.${cls}[data-item="${CSS.escape(item)}"]`);
  const rates: Rate[] = [...root.querySelectorAll<HTMLInputElement>(".ag-inc:checked")].map((box) => {
    const item = box.value;
    const note = field("ag-note", item)?.value.trim() ?? "";
    return { itemId: item, rate: Number(field("ag-rate", item)?.value ?? 0), currency: field("ag-cur", item)?.value ?? "", inclusive: field("ag-all", item)?.checked !== false, ...(note ? { note } : {}) };
  });
  const base = (root.querySelector(".ag-form") as HTMLElement | null)?.dataset["baseId"] ?? "";
  return { from: (root.querySelector("#ag-from") as HTMLInputElement | null)?.value ?? "", note: (root.querySelector("#ag-note-all") as HTMLTextAreaElement | null)?.value ?? "", rates, ...(base ? { revises: base } : {}), dropOk: (root.querySelector("#ag-dropok") as HTMLInputElement | null)?.checked === true };
}

// --- The tab ---
export function agreementsTabHtml(v: View, partnerId: string, benefits: { id: string; name: string }[]): string {
  // Rule (DECISIONS 457): agreements are rates. A person whose role does not show partner costs is told so, and is sent none.
  if (v.canCosts === false) return '<div class="note" role="status">Your role does not show partner costs and rates, so agreements are not shown. Ask your administrator if you need them.</div>';
  const today = v.today ?? "2026-01-01";
  const list = [...(v.agreements?.records ?? [])].filter((a) => a.partnerId === partnerId).sort((x, y) => y.from.localeCompare(x.from));
  const editing = v.agrEdit ?? "";
  const name = (id: string): string => benefits.find((b) => b.id === id)?.name ?? id;
  const can = v.canSendAgreements === true;
  const rows = list.map((a: Agreement) => {
    const st = statusOf(a, today);
    const rates = a.rates.map((r) => `${esc(name(r.itemId))} ${esc(r.currency)} ${money(r.rate)}${r.inclusive ? "" : " + extras"}`).join("<br>");
    const mine = a.orgApproved && !a.partnerApproved && !a.declined;
    const version = a.revises ? `<br><span class="muted">Version of ${esc(a.revises)}</span>` : "";
    const actions = [
      !a.orgApproved || a.declined ? `<button type="button" data-agr="edit" data-id="${esc(a.id)}">Correct</button>` : "",
      a.orgApproved && !a.declined ? `<button type="button" data-agr="revise" data-id="${esc(a.id)}" title="Make a new version of this agreement with a new price">Revise</button>` : "",
      (!a.orgApproved || a.declined) && can ? `<button type="button" class="primary" data-agr="send" data-id="${esc(a.id)}">Approve and send</button>` : "",
      mine ? `<button type="button" data-agr="withdraw" data-id="${esc(a.id)}">Take back</button>` : "",
      !a.orgApproved ? `<button type="button" data-agr="remove" data-id="${esc(a.id)}">Remove</button>` : "",
    ].join(" ");
    const who = [a.orgApproved ? `Organisation: ${esc(a.orgApproved.by)}, ${esc(shortDate(a.orgApproved.at))}` : "", a.partnerApproved ? `Partner: ${esc(a.partnerApproved.by)}, ${esc(shortDate(a.partnerApproved.at))}` : "", a.declined ? `Declined: ${esc(a.declined.reason)}` : ""].filter(Boolean).join("<br>");
    return `<tr><td class="ag-id"><b>${esc(a.id)}</b>${a.carriedOver ? '<br><span class="muted">Carried over</span>' : ""}${version}</td><td>${esc(shortDate(a.from))} to ${a.to ? esc(shortDate(a.to)) : "open"}</td><td><span class="pill ${PILL[st] ?? ""}">${esc(STATUS_LABEL[st])}</span></td><td>${rates}</td><td class="muted">${who}</td><td>${actions}</td></tr>`;
  }).join("");
  // Rule (DECISIONS 344): a new agreement is a new version of the one it follows. It starts from that agreement's rates, so a price change is editing one number, and a benefit cannot be forgotten by accident. A correction of a draft keeps the agreement it revises.
  const latest = list.find((a) => a.orgApproved && !a.declined);
  const chosen = v.agrBase ? list.find((a) => a.id === v.agrBase) : undefined;
  const editedDraft = editing !== "" && editing !== "new" ? list.find((x) => x.id === editing) : undefined;
  const base = editedDraft?.revises ? list.find((a) => a.id === editedDraft.revises) : editing === "new" ? chosen ?? latest : undefined;
  const draft: AgreementDraft = v.agrDraft ?? (editedDraft ? { from: editedDraft.from, note: editedDraft.note, rates: editedDraft.rates } : { from: "", note: "", rates: base?.rates ?? [] });
  const form = editing === "" ? "" : formHtml(v, partnerId, benefits, editing, draft, v.agrError ?? "", base);
  return `<div class="pf-body">${v.message ? `<div class="note">${esc(v.message)}</div>` : ""}
    <section><h3>Agreements <span class="muted">(${list.length})</span></h3>
    <p class="muted">The rate agreed for each benefit this partner delivers. An agreement is active only when the organisation and the partner have both approved it. Each gift keeps the agreement it was assigned under, so a new price never changes work already given out.</p>
    ${list.length ? `<div class="tablewrap"><table><thead><tr><th>Agreement</th><th>Applies</th><th>Status</th><th>Rates</th><th>Approvals</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">No agreement yet. Make the first one.</div>'}
    ${editing === "" ? `<div class="actions"><button type="button" class="primary" data-agr="new">New agreement</button></div>` : ""}</section>${form}</div>`;
}

// Keeps the "what is different" box and the confirmation box up to date while a rate is typed. Only those two are redrawn, so typing is never interrupted.
export function refreshDiff(root: ParentNode): void {
  const form = root.querySelector(".ag-form") as HTMLElement | null;
  const box = root.querySelector("#ag-diff") as HTMLElement | null;
  if (!form || !box || !form.dataset["baseId"]) return;
  const base = JSON.parse(form.dataset["base"] ?? "[]") as Rate[];
  const names = new Map([...root.querySelectorAll<HTMLInputElement>(".ag-inc")].map((i) => [i.value, i.parentElement?.textContent?.trim() ?? i.value]));
  const rates = readAgreementForm(root).rates;
  const dropped = diffRates(base, rates).dropped.length > 0;
  box.innerHTML = `<h4>What is different from ${esc(form.dataset["baseId"] ?? "")}</h4>${diffHtml(base, rates, (id) => names.get(id) ?? id)}`;
  const ok = root.querySelector(".ag-dropok") as HTMLElement | null;
  if (ok) ok.hidden = !dropped;
}

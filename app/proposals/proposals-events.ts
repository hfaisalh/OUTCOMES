/**
 * proposals-events.ts
 *
 * What it does: puts the Proposals windows on the screen and handles their buttons and forms (DECISIONS 414): each one sends one prp-* request (server when signed in, the same rules in the browser in the demo), then draws the window again with the answer.
 * Who calls it: app/main.ts, once (installProposalsEvents). Depends on: app/state.ts, the views in this folder, the shared window helpers, outcomeChange and the live reload.
 * Data flow: a click or a submitted form -> a request -> the new proposals in the state -> the page and the open window drawn again. When work orders were released, Gifts is reloaded so they show at once.
 */

import { removeThen } from "../shared/ask";
import { roleChoices } from "../../modules/30-privileges/role-sets";
import { PERMISSIONS } from "../menu";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { reloadLive } from "../session/live";
import { view } from "../session/view";
import { shell } from "../shell";
import { dropWindow, putWindow } from "../shared/windows";
import { forgetWindowTab } from "../shared/window-tabs-events";
import { state } from "../state";
import { deliveryFlags } from "../../modules/12-progress/progress";
import { standingsOf } from "../allocation/progress-page";
import { funderWindowHtml } from "./funder-window";
import { newProposalHtml, proposalWindowHtml } from "./proposal-window";
import { proposalsUi } from "./proposals-ui";
import { showSaveAnswer } from "../shared/save-as-new";
import { isPossibleMatch } from "../../modules/33-look-alike/look-alike";

// --- Drawing the open window ---
const canApprove = (): boolean => !state.live() || (state.me?.perms ?? []).includes(PERMISSIONS.approveRelease);
const partners = () => state.projects.map((p) => ({ id: p.id, name: p.name })).sort((a, b) => a.name.localeCompare(b.name));
// The items a price list can offer: those OUTCOMES has seen on gifts, and the CRM's whole catalogue, once each.
function knownItems(): { id: string; name: string }[] {
  const m = new Map<string, string>();
  for (const i of view().flaggedItems) m.set(i.id, i.name);
  for (const i of state.itemCatalogue) if (!m.has(i.id)) m.set(i.id, i.name);
  return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

export function renderProposals(): void {
  let root = document.getElementById("prp-root");
  if (!root) { root = document.createElement("div"); root.id = "prp-root"; document.body.appendChild(root); }
  const ui = proposalsUi;
  if (ui.open === "") return dropWindow(root);
  const html = ui.open === "funder" ? funderWindowHtml({ proposals: state.proposals, id: ui.funderId, items: knownItems(), people: (state.me?.logins ?? []).filter((l) => l.role === "funder" && l.funderId === ui.funderId), chosenTab: state.winTabs["fnd"], error: ui.error, superLinks: state.superLinks, live: state.live(), roleNames: Object.fromEntries(roleChoices("funder", state.me?.privileges?.platform, state.me?.privileges?.org).map((r) => [r.id, r.name])) })
    : ui.open === "new" ? newProposalHtml(state.proposals, ui.error)
    : proposalWindowHtml({ stageOf: stageReader(), proposals: state.proposals, id: ui.id, chosenTab: state.winTabs["prp"], partners: partners(), workOrders: state.workOrders, assignedTo: (key) => { const a = state.assignments.records.find((x) => x.key === key); return a ? partners().find((p) => p.id === a.partnerId)?.name ?? a.partnerId : ""; }, canApprove: canApprove(), today: new Date().toISOString().slice(0, 10), error: ui.error });
  putWindow(root, html);
  for (const k of root.querySelectorAll<HTMLSelectElement>("[data-prp-kind]")) showMonths(k);
}
// Delivered and complete, read the way the Progress page reads them, so the two never disagree.
function stageReader(): (key: string) => { delivered: boolean; complete: boolean } {
  const byKey = new Map(standingsOf(view()).map((s) => [s.key, s]));
  return (key) => { const s = byKey.get(key); return { delivered: !!s && deliveryFlags(s).delivered, complete: s?.complete === true }; };
}
function close(): void { proposalsUi.open = ""; proposalsUi.error = ""; forgetWindowTab("prp"); forgetWindowTab("fnd"); dropWindow(document.getElementById("prp-root")); }
// Months is asked only for a line that runs monthly.
function showMonths(kind: HTMLSelectElement): void { const m = kind.form?.querySelector<HTMLElement>(".prp-months"); if (m) m.hidden = kind.value !== "living"; }

// --- Sending one request ---
async function send(body: Record<string, unknown>, after?: () => void): Promise<void> {
  await outcomeChange(body);
  proposalsUi.error = lastError();
  if (!proposalsUi.error) after?.();
  // Released work orders are new gifts: reload them, so Gifts and Assignment show them now.
  if (!proposalsUi.error && state.live() && state.proposalReleased > 0) await reloadLive();
  renderProposals();
}

// Rule (DECISIONS 461): a funder whose name looks like another's is asked about in the form itself, with a "Save as new" button, so what was typed stays.
async function saveFunder(form: HTMLFormElement, body: Record<string, unknown>, allowSimilar: boolean): Promise<void> {
  await outcomeChange({ ...body, ...(allowSimilar ? { allowSimilar: true } : {}) });
  if (!isPossibleMatch(lastError()) || !form.isConnected) {
    proposalsUi.error = lastError();
    if (!proposalsUi.error && body["action"] === "prp-funder-add") { proposalsUi.open = "funder"; proposalsUi.funderId = state.proposals.funders.at(-1)?.id ?? ""; } // the new funder's profile opens
    return renderProposals();
  }
  state.message = ""; // the question is put in the form, not above the page
  shell.draw();
  let box = form.querySelector<HTMLElement>(".prp-error");
  if (!box) { box = document.createElement("p"); box.className = "prp-error"; box.setAttribute("role", "alert"); const before = form.querySelector(".actions") ?? form.querySelector("button[type=submit]"); if (before) before.before(box); else form.append(box); }
  showSaveAnswer(box, lastError(), () => void saveFunder(form, body, true));
}

// --- Reading a form ---
const num = (f: FormData, k: string): number => Number(f.get(k) ?? "");
const text = (f: FormData, k: string): string => String(f.get(k) ?? "").trim();
function bodyOf(form: HTMLFormElement, submitter: HTMLElement | null): Record<string, unknown> | null {
  const f = new FormData(form), id = form.dataset.id ?? "";
  switch (form.dataset.prpForm) {
    case "funder-add": return { action: "prp-funder-add", name: text(f, "name"), currency: text(f, "currency") };
    case "funder-edit": return { action: "prp-funder-edit", funderId: id, name: text(f, "name"), currency: text(f, "currency"), contacts: text(f, "contacts"), crmCatalogueId: text(f, "crmCatalogueId") };
    case "cat-set": { const sel = form.querySelector<HTMLSelectElement>("select[name=itemId]"); return { action: "prp-cat-set", funderId: id, itemId: text(f, "itemId"), itemName: sel?.selectedOptions[0]?.dataset.name ?? "", price: num(f, "price") }; }
    case "create": return { action: "prp-create", funderId: text(f, "funderId"), name: text(f, "name"), start: text(f, "start"), end: text(f, "end"), proposalId: text(f, "proposalId") };
    case "edit": return { action: "prp-edit", id, name: text(f, "name"), start: text(f, "start"), end: text(f, "end") };
    case "line-add": return { action: "prp-line-add", id, itemId: text(f, "itemId"), kind: text(f, "kind"), qty: num(f, "qty"), months: num(f, "months"), price: num(f, "price") };
    case "line-close": return { action: "prp-line-close", id, lineId: form.dataset.line ?? "", reason: text(f, "reason") };
    case "decide": return { action: "prp-decide", id, approve: (submitter as HTMLButtonElement | null)?.value === "1", note: text(f, "note") };
    case "tranche-add": return { action: "prp-tranche-add", id, label: text(f, "label"), trigger: text(f, "trigger"), amount: num(f, "amount"), milestone: text(f, "milestone"), releases: [...f.keys()].filter((k) => k.startsWith("rel:")).map((k) => ({ lineId: k.slice(4), qty: num(f, k) })).filter((r) => r.qty > 0) };
    case "arrival": return { action: "prp-arrival", id: text(f, "proposalId"), arrivalId: form.dataset.arrival ?? "" }; // a funder payment from the CRM, counted on the proposal chosen (DECISIONS 505)
    case "pay": return { action: "prp-pay", id, date: text(f, "date"), amount: num(f, "amount"), ref: text(f, "ref"), source: "manual" };
    case "quote-ask": return { action: "prp-quote-ask", id, lineIds: f.getAll("lineIds").map(String), partnerIds: f.getAll("partnerIds").map(String) };
    case "choose": return { action: "prp-choose", id, lineId: form.dataset.line ?? "", partnerId: text(f, "partnerId") };
    case "close": {
      const actuals = [...form.querySelectorAll<HTMLElement>("[data-actual]")].map((row) => { const pid = row.dataset.actual ?? ""; return { partnerId: pid, cost: num(f, `cost:${pid}`), admin: num(f, `admin:${pid}`), note: text(f, `note:${pid}`) }; });
      return { action: "prp-close", id, underspend: text(f, "underspend"), amount: num(f, "amount"), movedTo: text(f, "movedTo"), note: text(f, "note"), actuals };
    }
    default: return null;
  }
}

// --- Copying text ---
function copy(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  void navigator.clipboard?.writeText(el.textContent ?? "").then(() => { state.message = "Copied."; }).catch(() => { getSelection()?.selectAllChildren(el); });
}

// --- The events ---
export function installProposalsEvents(): void {
  document.addEventListener("change", (e) => { const t = e.target as HTMLSelectElement; if (t.matches?.("[data-prp-kind]")) showMonths(t); });
  document.addEventListener("submit", (e) => {
    const form = (e.target as HTMLElement).closest?.("form[data-prp-form]") as HTMLFormElement | null;
    if (!form) return;
    e.preventDefault();
    const body = bodyOf(form, (e as SubmitEvent).submitter as HTMLElement | null);
    if (!body) return;
    const kind = form.dataset.prpForm;
    if (kind === "funder-add" || kind === "funder-edit") return void saveFunder(form, body, false);
    void send(body, () => {
      if (kind === "create") { proposalsUi.open = "proposal"; proposalsUi.id = state.proposals.records.at(-1)?.id ?? ""; }
    });
  });
  document.addEventListener("keydown", (e) => { const row = (e.target as HTMLElement).closest?.("[data-prp=open],[data-prp=open-funder]") as HTMLElement | null; if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); row.click(); } });
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest?.("[data-prp]") as HTMLElement | null;
    if (!el) return;
    const what = el.dataset.prp, id = el.dataset.id ?? "";
    proposalsUi.error = "";
    if (what === "new") { proposalsUi.open = "new"; return renderProposals(); }
    // Rule (DECISIONS 421): the page has two tabs, Proposals and Funders; a funder opens as a profile in tabs.
    if (what === "page") { const t = el.dataset.pageTab; proposalsUi.page = t === "funders" || t === "source-orders" || t === "sources" ? t : "proposals"; return shell.draw(); }
    if (what === "open-funder") { proposalsUi.open = "funder"; proposalsUi.funderId = id; return renderProposals(); }
    if (what === "new-funder") { proposalsUi.open = "funder"; proposalsUi.funderId = ""; return renderProposals(); }
    if (what === "open") { proposalsUi.open = "proposal"; proposalsUi.id = id; return renderProposals(); }
    if (what === "close") return close();
    if (what === "copy-notice") return copy("prp-notice");
    if (what === "copy-report") return copy("prp-report");
    if (what === "open-gifts") { close(); return shell.openGifts(el.dataset.label ?? "", (el.dataset.keys ?? "").split(",").filter((k) => k !== "")); }
    const body: Record<string, unknown> | null =
      what === "cat-remove" ? { action: "prp-cat-remove", funderId: el.dataset.funder, itemId: el.dataset.item }
      : what === "send" ? { action: "prp-send", id }
      : what === "line-remove" ? { action: "prp-line-remove", id, lineId: el.dataset.line }
      : what === "choose" ? { action: "prp-choose", id, lineId: el.dataset.line, partnerId: el.dataset.partner }
      : what === "milestone" ? { action: "prp-milestone", id, trancheId: el.dataset.tranche }
      : what === "release" ? { action: "prp-release", id, trancheId: el.dataset.tranche }
      : what === "tranche-remove" ? { action: "prp-tranche-remove", id, trancheId: el.dataset.tranche }
      : null;
    // Rule (DECISIONS 507): a removal asks first, in the same words as everywhere else.
    const asks: Record<string, string> = { "cat-remove": "this item from the funder's price list", "line-remove": "this line from the proposal", "tranche-remove": "this payment term" };
    if (body && what && asks[what]) return removeThen(asks[what]!, () => void send(body), what === "cat-remove" ? "Proposals already made keep their prices." : "");
    if (body) void send(body);
  });
}

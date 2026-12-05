/**
 * source-events.ts
 *
 * What it does: the buttons and forms of Sources and Source orders (DECISIONS 531): add, rename and retire a Source; raise, change, approve, copy and remove an order; add and take off its items. Draws the open window.
 * Who calls it: app/main.ts (installSourceEvents, once). Depends on: app/outcomes/outcome-change.ts for the request, the windows of this folder, the shell to redraw the page, and the ask window for a removal.
 * Data flow: a press or a form -> { action: "so-...", ... } -> the Source orders come back in the reply and the window and page are drawn again.
 *
 * Rules:
 * - Rule: a refusal is shown inside the window the person is in (or under the Sources form), never as a second message behind it.
 * - Rule: approving releases work orders, so the gifts are loaded again and Gifts and Assignment show them at once.
 * - Rule: approving and removing ask first.
 */

import { emptySourceOrders } from "../../modules/39-source-orders/types";
import { PERMISSIONS } from "../menu";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { reloadLive } from "../session/live";
import { view } from "../session/view";
import { askSure, removeThen } from "../shared/ask";
import { dropWindow, putWindow } from "../shared/windows";
import { shell } from "../shell";
import { state } from "../state";
import { newSourceOrderHtml, sourceOrderWindowHtml, type SourceWindowData } from "./source-order-window";
import { sourceUi } from "./source-ui";

// --- Drawing the open window ---
// The items an order can take: those seen on gifts and the organisation's whole items list, once each.
function knownItems(): { id: string; name: string }[] {
  const m = new Map<string, string>();
  for (const i of view().flaggedItems) m.set(i.id, i.name);
  for (const i of state.itemCatalogue) if (!m.has(i.id)) m.set(i.id, i.name);
  return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}
const windowData = (): SourceWindowData => ({
  orders: state.sourceOrders ?? emptySourceOrders(), id: sourceUi.id, items: knownItems(), error: sourceUi.error, today: new Date().toISOString().slice(0, 10),
  projects: state.giftProjects.map((g) => ({ id: g.id, name: g.name })).sort((a, b) => a.name.localeCompare(b.name)), canApprove: (state.me?.perms ?? []).includes(PERMISSIONS.approveRelease),
});

export function renderSourceOrders(): void {
  let root = document.getElementById("so-root");
  if (!root) { root = document.createElement("div"); root.id = "so-root"; document.body.appendChild(root); }
  if (sourceUi.open === "") return dropWindow(root);
  putWindow(root, sourceUi.open === "new" ? newSourceOrderHtml(windowData()) : sourceOrderWindowHtml(windowData()));
}
function close(): void { sourceUi.open = ""; sourceUi.error = ""; dropWindow(document.getElementById("so-root")); }

// --- Sending one request ---
async function send(body: Record<string, unknown>, after?: () => void): Promise<void> {
  await outcomeChange(body, true);
  sourceUi.error = lastError();
  if (!sourceUi.error) after?.();
  // Released work orders are new gifts: load them again, so Gifts and Assignment show them now.
  if (!sourceUi.error && body["action"] === "so-approve" && state.live() && state.proposalReleased > 0) await reloadLive();
  shell.draw();
  renderSourceOrders();
}

// --- Reading a form ---
const text = (f: FormData, k: string): string => String(f.get(k) ?? "").trim();
function bodyOf(form: HTMLFormElement): Record<string, unknown> | null {
  const f = new FormData(form), id = form.dataset["id"] ?? "";
  const details = () => ({ name: text(f, "name"), sourceId: text(f, "sourceId"), projectId: text(f, "projectId"), reportTo: text(f, "reportTo"), date: text(f, "date"), period: text(f, "period"), ref: text(f, "ref") });
  switch (form.dataset["soForm"]) {
    case "source-add": return { action: "so-source-add", name: text(f, "name") };
    case "source-rename": return { action: "so-source-rename", sourceId: id, name: text(f, "name") };
    case "create": return { action: "so-create", ...details() };
    case "edit": return { action: "so-edit", id, ...details() };
    case "line-add": { const sel = form.querySelector<HTMLSelectElement>("select[name=itemId]"); return { action: "so-line-add", id, itemId: text(f, "itemId"), itemName: sel?.selectedOptions[0]?.dataset["name"] ?? "", kind: text(f, "kind"), qty: Number(f.get("qty") ?? ""), price: Number(f.get("price") ?? "") }; }
    default: return null;
  }
}

// --- The events ---
export function installSourceEvents(): void {
  // Choosing an item offers the organisation's own price for it.
  document.addEventListener("change", (e) => {
    const sel = e.target as HTMLSelectElement;
    if (!sel.matches?.("[data-so-item]")) return;
    const price = sel.form?.querySelector<HTMLInputElement>("input[name=price]"), own = sel.selectedOptions[0]?.dataset["price"] ?? "";
    if (price && own !== "") price.value = own;
  });
  document.addEventListener("submit", (e) => {
    const form = (e.target as HTMLElement).closest?.("form[data-so-form]") as HTMLFormElement | null;
    if (!form) return;
    e.preventDefault();
    const body = bodyOf(form);
    if (!body) return;
    const kind = form.dataset["soForm"];
    void send(body, () => {
      if (kind === "create") { sourceUi.open = "order"; sourceUi.id = state.sourceOrders?.orders.at(-1)?.id ?? ""; }
      if (kind === "source-rename") sourceUi.renaming = "";
    });
  });
  document.addEventListener("keydown", (e) => { const row = (e.target as HTMLElement).closest?.("tr[data-so=open]") as HTMLElement | null; if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); row.click(); } });
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest?.("[data-so]") as HTMLElement | null;
    if (!el) return;
    const what = el.dataset["so"], id = el.dataset["id"] ?? "";
    sourceUi.error = "";
    if (what === "new") { sourceUi.open = "new"; return renderSourceOrders(); }
    if (what === "open") { sourceUi.open = "order"; sourceUi.id = id; return renderSourceOrders(); }
    if (what === "close") { close(); return shell.draw(); }
    if (what === "rename") { sourceUi.renaming = id; return shell.draw(); }
    if (what === "rename-cancel") { sourceUi.renaming = ""; return shell.draw(); }
    if (what === "retire") return void send({ action: "so-source-retire", sourceId: id, retired: el.dataset["retired"] === "1" });
    if (what === "line-drop") return void send({ action: "so-line-drop", id, lineId: el.dataset["line"] });
    if (what === "copy") return void send({ action: "so-copy", id }, () => { sourceUi.id = state.sourceOrders?.orders.at(-1)?.id ?? id; });
    if (what === "approve") return void askSure("Approve this order? Its work orders are made at once and the order can no longer be changed.", "Approve and release", false).then((ok) => { if (ok) void send({ action: "so-approve", id }); });
    if (what === "remove") removeThen("this draft order", () => void send({ action: "so-remove", id }, close));
  });
}

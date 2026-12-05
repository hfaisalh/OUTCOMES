/**
 * governance-events.ts
 *
 * What it does: what happens when a person uses the Governance pages and windows (DECISIONS 515): saving a form, answering an assessment question, opening and closing a window, adding or removing a line of a list, and each step of a file, a mandate and a call.
 * Who calls it: loaded by app/main.ts, which registers the listeners once. Depends on: governance-ui.ts (the screen state), form-html.ts (reading a form from the page), the shared question (app/shared/ask.ts) and the server call.
 * Data flow: a press -> what is typed is kept as a draft -> one request (gov-*) -> the server's answer is drawn. A draft is dropped only when its own save is accepted.
 *
 * Rules:
 * - Rule: nothing typed is lost by a redraw, a refusal or an answer pressed in another tab: every open form is kept as a draft before any request.
 * - Rule: a step that reads the saved form (send for signature, issue, record a decision) saves the draft first, and stops if the save is refused.
 * - Rule: removing a draft, and issuing a call (which freezes it), ask first, in the page.
 */

import type { FormData } from "../../modules/36-governance/forms";
import { emptyGovernance } from "../../modules/36-governance/types";
import { MAX_THROUGH_BYTES, uploadRefusal } from "../../modules/37-doc-store/filing";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { askSure, removeThen } from "../shared/ask";
import { shell } from "../shell";
import { state } from "../state";
import { readForm } from "./form-html";
import { govUi, type WinKind } from "./governance-state";

// --- Drafts: what is typed and not saved ---
const savedOf = (key: string): FormData | undefined => {
  const g = state.governance ?? emptyGovernance();
  return key === "profile" ? g.profile.form : key === "protocol" ? g.protocol : (g.files.find((x) => x.id === key) ?? g.mandates.find((x) => x.id === key) ?? g.calls.find((x) => x.id === key) ?? (g.mous ?? []).find((x) => x.id === key))?.form;
};
const tidy = (d: FormData): string => JSON.stringify([Object.entries(d.values).filter(([, v]) => v !== "").sort(), Object.entries(d.rows).filter(([, r]) => r.length > 0).sort()]);
// Every form on the page is read; one that differs from what is saved is kept as a draft.
function keepDrafts(): void {
  document.querySelectorAll<HTMLElement>("[data-gov-form]").forEach((root) => {
    const key = root.dataset["govForm"] ?? "";
    if (!root.querySelector("[data-gf],[data-gl]")) return; // a frozen form has nothing to read
    const now = readForm(root), saved = savedOf(key);
    if (!saved) return;
    // Only the lists drawn on the page are compared, so one that is not shown is not taken for emptied.
    const same = tidy(now) === tidy({ values: saved.values, rows: Object.fromEntries(Object.keys(now.rows).map((k) => [k, saved.rows[k] ?? []])) });
    if (same) delete govUi.drafts[key]; else govUi.drafts[key] = now;
  });
}

// --- One request ---
async function send(body: Record<string, unknown>, savesKey = ""): Promise<boolean> {
  keepDrafts();
  govUi.error = ""; govUi.note = "";
  await outcomeChange(body);
  const e = lastError();
  if (e !== "") govUi.error = e; else if (savesKey !== "") delete govUi.drafts[savesKey];
  state.message = ""; // the page shows its own note, where the person is looking
  shell.draw();
  return e === "";
}
const formOf = (key: string): FormData => { keepDrafts(); return govUi.drafts[key] ?? savedOf(key) ?? { values: {}, rows: {} }; };
// Saves a form's draft, if it has one, before a step that reads the saved form.
async function saveFirst(action: string, key: string): Promise<boolean> {
  keepDrafts();
  return govUi.drafts[key] === undefined ? true : send({ action, ...(key === "profile" || key === "protocol" ? {} : { id: key }), form: govUi.drafts[key] }, key);
}

// --- Lines of a list ---
function addRow(b: HTMLElement): void {
  const table = b.closest(".gv-list")?.querySelector<HTMLTableElement>("table[data-gl]");
  const last = table?.querySelector<HTMLElement>("tbody tr:last-child");
  if (!table || !last || table.querySelectorAll("tbody tr").length >= Number(table.dataset["max"] ?? "50")) return;
  const row = last.cloneNode(true) as HTMLElement;
  row.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-gc]").forEach((el) => { el.value = ""; el.removeAttribute("id"); });
  last.after(row);
  row.querySelector<HTMLElement>("[data-gc]")?.focus();
}
function delRow(b: HTMLElement): void {
  const row = b.closest("tr"), body = row?.parentElement;
  if (!row || !body) return;
  if (body.children.length > 1) row.remove(); else row.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-gc]").forEach((el) => { el.value = ""; });
}

// --- Uploading one document (DECISIONS 521) ---
let uploadField = "";
const asBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, "")); r.onerror = () => reject(new Error("The file could not be read.")); r.readAsDataURL(file); });
async function uploadChosen(file: File): Promise<void> {
  const field = uploadField;
  const refusal = uploadRefusal(file.name, file.size, MAX_THROUGH_BYTES);
  if (refusal) { keepDrafts(); govUi.error = refusal; govUi.note = ""; return shell.draw(); }
  let base64 = "";
  try { base64 = await asBase64(file); } catch { keepDrafts(); govUi.error = "The file could not be read."; return shell.draw(); }
  const ok = await send({ action: "gov-doc-upload", field, name: file.name, mime: file.type, base64 });
  // What was typed elsewhere stays as a draft; this line now reads what the server filed.
  const draft = govUi.drafts["profile"];
  if (ok && draft) { draft.values[field] = "yes"; delete draft.values[`${field}.link`]; shell.draw(); }
}

// --- Events ---
const page = (globalThis as { document?: Document }).document;

page?.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const b = t.closest?.("[data-gov]") as HTMLElement | null;
  if (!b) return;
  const what = b.dataset["gov"] ?? "", id = b.dataset["id"] ?? "";
  if (b.tagName === "TR" && t.closest("input,select,button,a")) return; // a row's own button does its own work
  if (what === "close-overlay" && t !== b) return;
  if (what === "row-add") return addRow(b);
  if (what === "row-del") return delRow(b);
  if (what === "close" || what === "close-overlay") { keepDrafts(); govUi.win = { kind: "", id: "" }; govUi.askDecline = false; govUi.error = ""; govUi.note = ""; return shell.draw(); }
  if (what === "win") { keepDrafts(); govUi.win = { kind: (b.dataset["kind"] ?? "") as WinKind, id }; govUi.askDecline = false; govUi.error = ""; govUi.note = ""; return shell.draw(); }
  if (what === "decline-ask" || what === "decline-cancel") { keepDrafts(); govUi.askDecline = what === "decline-ask"; shell.draw(); if (govUi.askDecline) document.getElementById("gv-why")?.focus(); return; }
  // Rule (DECISIONS 521): the Upload button of a line opens the file chooser; the file is sent once chosen.
  if (what === "upload") { uploadField = b.dataset["field"] ?? ""; const input = document.getElementById("gv-upload") as HTMLInputElement | null; if (input) { input.value = ""; input.click(); } return; }
  if (what === "sample-load") return void send({ action: "gov-sample-load" });
  if (what === "sample-clear") return removeThen("the sample Governance records", () => void send({ action: "gov-sample-clear" }));
  if (what === "profile-save") return void send({ action: "gov-profile-save", form: formOf("profile") }, "profile");
  if (what === "profile-confirm") return void send({ action: "gov-profile-confirm" });
  if (what === "protocol-save") return void send({ action: "gov-protocol-save", form: formOf("protocol") }, "protocol");
  if (what === "answer") return void send({ action: "gov-answer", file: b.dataset["file"] ?? "", question: b.dataset["q"], answer: b.dataset["a"] ?? "" });
  if (what === "file-open") return void send({ action: "gov-file-open", kind: b.dataset["kind"], refId: b.dataset["ref"] ?? "", name: b.dataset["name"] ?? "" });
  if (what === "file-save") return void send({ action: "gov-file-save", id, form: formOf(id) }, id);
  if (what === "file-decide") return void saveFirst("gov-file-save", id).then((ok) => { if (ok) void send({ action: "gov-file-decide", id, result: b.dataset["result"] }); });
  if (what === "mandate-new") return void send({ action: "gov-mandate-new" });
  if (what === "mandate-save") return void send({ action: "gov-mandate-save", id, form: formOf(id) }, id);
  if (what === "mandate-send") return void saveFirst("gov-mandate-save", id).then((ok) => { if (ok) void send({ action: "gov-mandate-send", id }); });
  if (what === "mandate-sign") return void askSure("Sign this mandate? Your name and the time are recorded as your signature.", "Sign", false).then((ok) => { if (ok) void send({ action: "gov-mandate-sign", id }); });
  if (what === "mandate-reopen") return void askSure("Take this mandate back to draft? Its signatures are cleared, and it must be sent for signature again.", "Take back to draft", false).then((ok) => { if (ok) void send({ action: "gov-mandate-reopen", id }); });
  if (what === "mandate-remove") return removeThen("this draft mandate", () => void send({ action: "gov-mandate-remove", id }));
  if (what === "mou-new") return void send({ action: "gov-mou-new", kind: b.dataset["kind"], refId: b.dataset["ref"] ?? "", name: b.dataset["name"] ?? "" });
  if (what === "mou-save") return void send({ action: "gov-mou-save", id, form: formOf(id) }, id);
  if (what === "mou-send") return void saveFirst("gov-mou-save", id).then((ok) => { if (ok) void askSure("Send this MoU for signature? Its wording is frozen from now: a change after this is a new version.", "Send for signature", false).then((yes) => { if (yes) void send({ action: "gov-mou-send", id }); }); });
  if (what === "mou-sign") return void askSure("Sign this MoU? Your name and the time are recorded as your signature.", "Sign", false).then((ok) => { if (ok) void send({ action: "gov-mou-sign", id }); });
  if (what === "mou-reopen") return void askSure("Take this MoU back to draft? Its signatures are cleared, and it must be sent for signature again.", "Take back to draft", false).then((ok) => { if (ok) void send({ action: "gov-mou-reopen", id }); });
  if (what === "mou-renew") return void send({ action: "gov-mou-renew", id });
  if (what === "mou-remove") return removeThen("this draft MoU", () => void send({ action: "gov-mou-remove", id }));
  // Rule: printing shows only the document, so what is printed or saved as a PDF is the MoU and nothing else.
  if (what === "print") { document.documentElement.classList.add("gv-printing"); const done = (): void => { document.documentElement.classList.remove("gv-printing"); window.removeEventListener("afterprint", done); }; window.addEventListener("afterprint", done); window.print(); return; }
  if (what === "call-new") return void send({ action: "gov-call-new", mandateId: id });
  if (what === "call-save") return void send({ action: "gov-call-save", id, form: formOf(id) }, id);
  if (what === "call-issue") return void saveFirst("gov-call-save", id).then((ok) => { if (ok) void askSure("Issue this call? It is given its number and can no longer be changed. A correction would be a new call.", "Issue the call", false).then((yes) => { if (yes) void send({ action: "gov-call-issue", id }); }); });
  if (what === "call-close") return void askSure("Close this call? It stays as a record.", "Close the call", false).then((ok) => { if (ok) void send({ action: "gov-call-close", id }); });
  if (what === "call-remove") return removeThen("this draft call", () => void send({ action: "gov-call-remove", id }));
});

page?.addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement | null;
  if (input?.id !== "gv-upload" || !input.files?.[0]) return;
  void uploadChosen(input.files[0]);
});

page?.addEventListener("submit", (e) => {
  const form = (e.target as HTMLElement).closest?.("form[data-gov-form]") as HTMLFormElement | null;
  const kind = form?.dataset["govForm"];
  if (!form || !["file-new", "call-new", "decline", "mou-new", "countersign", "mou-end"].includes(kind ?? "")) return;
  e.preventDefault();
  const data = new FormData(form);
  if (kind === "file-new") void send({ action: "gov-file-open", kind: "other", refId: "", name: String(data.get("name") ?? "") });
  else if (kind === "mou-new") void send({ action: "gov-mou-new", kind: "other", refId: "", name: String(data.get("name") ?? "") });
  else if (kind === "countersign") void send({ action: "gov-mou-countersign", id: form.dataset["id"] ?? "", names: String(data.get("names") ?? ""), on: String(data.get("on") ?? "") });
  else if (kind === "mou-end") void send({ action: "gov-mou-end", id: form.dataset["id"] ?? "", why: String(data.get("why") ?? "") }).then((ok) => { if (ok) { govUi.askDecline = false; shell.draw(); } });
  else if (kind === "call-new") void send({ action: "gov-call-new", mandateId: String(data.get("mandateId") ?? "") });
  else void send({ action: "gov-mandate-decline", id: form.dataset["id"] ?? "", why: String(data.get("why") ?? "") }).then((ok) => { if (ok) { govUi.askDecline = false; shell.draw(); } });
});

page?.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && govUi.win.kind !== "" && !document.querySelector("dialog.ask-pop")) { keepDrafts(); govUi.win = { kind: "", id: "" }; govUi.askDecline = false; shell.draw(); return; }
  const row = (e.target as HTMLElement).closest?.("tr.rowlink[data-gov]") as HTMLElement | null;
  if (row && e.key === "Enter" && e.target === row) row.click();
});

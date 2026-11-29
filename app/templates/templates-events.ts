/**
 * templates-events.ts
 *
 * What it does: what happens on the Templates page (DECISIONS 350): open or start a template, type in the form, drop a field in at the cursor, change the preview's width, view and conditions, save, remove, add the starters and reset to a starter.
 * Who calls it: loaded by app/draw/page-body.ts. Depends on: the shell's calls (app/shell.ts), the screen state (app/state.ts), the preview (templates-preview.ts) and the pure rules in modules/22-templates.
 * Data flow: typing changes the draft and redraws only the preview, so the cursor never moves. Opening, saving and the other buttons ask the shell to change the templates (server or demo) and draw the page again.
 *
 * Rules:
 * - Rule: typing never redraws the page. Only the preview below it is drawn again, so what is being typed is never lost.
 * - Rule: Save sends the draft. A refusal is shown in words under the title and the draft is left as it was, so it can be corrected.
 */

import { reportFieldsOf } from "../../modules/22-templates/report-fields";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { shell } from "../shell";
import { state } from "../state";
import { previewHtml } from "./templates-preview";
import { isDirty, openTemplate } from "./templates-ui";

const ui = (): typeof state.tplUi => state.tplUi;
const extras = () => reportFieldsOf(state.outcomeTypes, state.kindFeatures as SavedFeatures);

// Only the preview is drawn again while a person types, and the buttons above it keep their state.
function refreshPreview(): void {
  const out = document.getElementById("tp-out");
  if (out) out.innerHTML = previewHtml(ui(), extras());
  document.querySelectorAll<HTMLElement>("[data-tpl=width]").forEach((b) => { const on = b.dataset["w"] === ui().width; b.setAttribute("aria-pressed", String(on)); b.classList.toggle("on", on); });
  document.querySelectorAll<HTMLElement>("[data-tpl=mode]").forEach((b) => { const on = b.dataset["m"] === ui().mode; b.setAttribute("aria-pressed", String(on)); b.classList.toggle("on", on); });
  const dirty = document.getElementById("tp-dirty");
  if (dirty) dirty.hidden = !isDirty(ui(), state.templates.records.find((t) => t.id === ui().sel));
}

// Ask the server (or the demo) and show the refusal, if any, in words.
async function run(body: Record<string, unknown>): Promise<void> {
  ui().error = ""; ui().note = ""; ui().warnings = [];
  await shell.outcomeChange(body);
  const e = shell.lastError();
  if (e !== "") { ui().error = e; shell.draw(); }
}

document.addEventListener("input", (e) => {
  const t = e.target as (HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) | null;
  const key = t?.dataset?.["tplIn"] as "name" | "kind" | "subject" | "html" | undefined;
  if (!t || key === undefined) return;
  ui()[key] = t.value;
  refreshPreview();
});

document.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement | null;
  const flag = t?.dataset?.["tplFlag"];
  if (!t || flag === undefined) return;
  ui().flags[flag] = t.checked;
  refreshPreview();
});

document.addEventListener("click", (e) => {
  // From a workflow's Template row: go to the Templates page, with that template open when there is one.
  const g = (e.target as HTMLElement).closest?.("[data-tpl-goto]") as HTMLElement | null;
  if (g && g.dataset["tplGoto"] !== undefined) { const t = state.templates.records.find((x) => x.id === g.dataset["tplGoto"]); if (t) openTemplate(ui(), t); state.page = "templates"; return shell.draw(); }
  const b = (e.target as HTMLElement).closest?.("[data-tpl]") as HTMLElement | null;
  if (!b) return;
  const u = ui();
  switch (b.dataset["tpl"]) {
    case "new": openTemplate(u, undefined); return shell.draw();
    case "open": openTemplate(u, state.templates.records.find((t) => t.id === b.dataset["id"])); return shell.draw();
    case "starters": return void run({ action: "tpl-starters" });
    case "save": return void run({ action: "tpl-save", ...(u.sel !== "new" ? { id: u.sel } : {}), name: u.name, kind: u.kind, subject: u.subject, html: u.html });
    case "reset": return void run({ action: "tpl-reset", id: u.sel });
    case "remove-ask": u.confirmRemove = true; return shell.draw();
    case "remove-cancel": u.confirmRemove = false; return shell.draw();
    case "remove": return void run({ action: "tpl-remove", id: u.sel });
    case "width": u.width = b.dataset["w"] === "mobile" ? "mobile" : "desktop"; return refreshPreview();
    case "mode": u.mode = b.dataset["m"] === "text" ? "text" : "email"; return refreshPreview();
    case "ins": return insert(b.dataset["text"] ?? "");
  }
});

// Put a field or a section where the cursor is in the subject or the HTML (the one last used; the HTML by default).
let last = "tp-html";
document.addEventListener("focusin", (e) => { const id = (e.target as HTMLElement | null)?.id; if (id === "tp-html" || id === "tp-subject") last = id; });
function insert(text: string): void {
  const el = document.getElementById(last) as HTMLInputElement | HTMLTextAreaElement | null;
  if (!el) return;
  const at = el.selectionStart ?? el.value.length, end = el.selectionEnd ?? at;
  // A section inserts as an open and a close: the cursor lands between them so the words go inside.
  const inside = text.includes("{{/if}}") ? text.indexOf("{{/if}}") : -1;
  if (last === "tp-subject" && inside >= 0) return;
  el.value = el.value.slice(0, at) + text + el.value.slice(end);
  const pos = at + (inside >= 0 ? inside : text.length);
  el.focus(); el.setSelectionRange(pos, pos);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

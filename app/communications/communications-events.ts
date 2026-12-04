/**
 * communications-events.ts
 *
 * What it does: what happens on the Communications page (DECISIONS 352): look at one status, choose messages, open one, build what is due, download a file, mark messages sent or failed, bring a results file back, remove a queued one and save the page addresses.
 * Who calls it: loaded by app/draw/page-body.ts. Depends on: the shell's calls (app/shell.ts), the screen state (app/state.ts), communications-ui.ts and the results reader (modules/23-outbox/results.ts).
 * Data flow: a click or change asks the shell to change the outbox (server or demo) and the page is drawn again with the answer; choosing, opening and the preview width only change the screen's memory.
 *
 * Rules:
 * - Rule: a refusal is shown in words under the title and nothing is changed.
 * - Rule: a results file is read in the browser and only its rows (ID, status, time, note) are sent. Nothing else leaves the computer.
 * - Rule: choosing a message by its box never opens it, and opening a row never changes the choice.
 * - Rule (DECISIONS 355): switching a link off, making a new one and switching off all the links of a donor ask for a second press, and anything else the person does cancels the question.
 */

import { removeThen } from "../shared/ask";
import { parseResults } from "../../modules/23-outbox/results";
import { emptyEmailSettings, type EmailSettings } from "../../modules/27-email/types";
import { shell } from "../shell";
import { state } from "../state";

const ui = (): typeof state.obxUi => state.obxUi;

// Ask the server (or the demo) and show the refusal, if any, in words.
async function run(body: Record<string, unknown>): Promise<void> {
  ui().error = ""; ui().note = ""; ui().skipped = []; ui().unknown = []; ui().problems = [];
  await shell.outcomeChange(body);
  const e = shell.lastError();
  if (e !== "") { ui().error = e; shell.draw(); }
}

const eml = (name: string): HTMLInputElement | null => document.querySelector<HTMLInputElement>(`[data-obx-eml="${name}"]`);
// The mail settings as typed. Only the fields on the card for the chosen provider exist, so the other provider's fields keep what was saved.
const emailForm = (): Record<string, unknown> => ({
  provider: eml("provider")?.value === "smtp" ? "smtp" : "graph", enabled: eml("enabled")?.checked === true, secretName: eml("secretName")?.value.trim() ?? "",
  ...(eml("tenantId") ? { tenantId: eml("tenantId")?.value.trim() ?? "", clientId: eml("clientId")?.value.trim() ?? "" } : {}),
  ...(eml("host") ? { host: eml("host")?.value.trim() ?? "", port: Number(eml("port")?.value ?? 587), username: eml("username")?.value.trim() ?? "", secure: eml("secure")?.checked === true } : {}),
});
const checked = (name: string): boolean => document.querySelector<HTMLInputElement>(`[data-obx-set="${name}"]`)?.checked === true;
const input = (name: string): string => (document.querySelector<HTMLInputElement>(`[data-obx-set="${name}"]`)?.value ?? "").trim();

document.addEventListener("click", (e) => {
  const t = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-obx]");
  if (!t || (e.target as HTMLElement).closest("[data-obx-pick]")) return;
  const d = t.dataset;
  const what = d["obx"];
  if (what !== "ask" && ui().confirm !== "") ui().confirm = ""; // any other click cancels the question
  if (what === "tile") { ui().filter = d["s"] === ui().filter || d["s"] === "all" ? "all" : (d["s"] as typeof state.obxUi.filter); shell.draw(); }
  else if (what === "open") { ui().open = ui().open === d["id"] ? "" : (d["id"] ?? ""); shell.draw(); document.getElementById("obx-detail")?.scrollIntoView?.({ block: "nearest" }); }
  else if (what === "close") { ui().open = ""; shell.draw(); }
  else if (what === "width") { ui().width = d["w"] === "mobile" ? "mobile" : "desktop"; shell.draw(); }
  else if (what === "build") void run({ action: "obx-build" });
  else if (what === "download") void run({ action: "obx-export", format: ui().format, mode: ui().mode, ...(ui().picked.length > 0 ? { ids: ui().picked } : {}) });
  else if (what === "mark-chosen") void run({ action: "obx-mark", status: d["status"], ids: ui().picked });
  else if (what === "mark-one") void run({ action: "obx-mark", status: d["status"], ids: [d["id"]] });
  else if (what === "ask") { ui().confirm = d["key"] ?? ""; shell.draw(); document.querySelector<HTMLElement>(".obx-sure button")?.focus(); }
  else if (what === "unsure") { shell.draw(); }
  else if (what === "revoke-one") void run({ action: "obx-revoke", ids: [d["id"]] });
  else if (what === "reissue-one") void run({ action: "obx-reissue", id: d["id"] });
  else if (what === "revoke-donor") void run({ action: "obx-revoke", donorId: d["donor"] });
  else if (what === "remove-one") removeThen("this message", () => void run({ action: "obx-remove", ids: [d["id"]] }), "It is not sent.");
  else if (what === "upload") document.getElementById("obx-file")?.click();
  else if (what === "save-email") { // what was typed is kept on screen until the save is accepted, so a refusal loses nothing
    const f = emailForm();
    ui().emailDraft = { ...(state.outbox.host?.email ?? emptyEmailSettings()), ...f } as EmailSettings;
    void run({ action: "obx-email-save", ...f }).then(() => { if (ui().error === "") { delete ui().emailDraft; shell.draw(); } });
  }
  else if (what === "test-email") void run({ action: "obx-email-test", to: eml("testTo")?.value.trim() ?? "" });
  else if (what === "send") { ui().confirm = ""; void run({ action: "obx-send", confirm: true, ...(ui().picked.length > 0 ? { ids: ui().picked } : {}) }); }
  else if (what === "save-settings") void run({ action: "obx-settings", baseUrl: input("baseUrl"), givingUrl: input("givingUrl"), organisation: input("organisation"), protection: input("protection"), keepDonorEmail: checked("keep") });
});

// A row opens from the keyboard too.
document.addEventListener("keydown", (e) => {
  const t = e.target as HTMLElement | null;
  if (!t || t.dataset?.["obx"] !== "open" || (e.key !== "Enter" && e.key !== " ")) return;
  e.preventDefault();
  t.click();
});

document.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement | HTMLSelectElement | null;
  if (!t) return;
  if (t.dataset?.["obxEml"] === "provider") { // switching the provider redraws the card, keeping what was typed
    const was = state.outbox.host?.email ?? emptyEmailSettings();
    ui().emailDraft = { ...was, ...ui().emailDraft, ...(emailForm() as object), provider: t.value === "smtp" ? "smtp" : "graph" } as EmailSettings;
    shell.draw(); return;
  }
  const pick = t.dataset?.["obxPick"];
  if (pick !== undefined) {
    ui().picked = (t as HTMLInputElement).checked ? [...new Set([...ui().picked, pick])] : ui().picked.filter((x) => x !== pick);
    shell.draw();
    document.querySelector<HTMLElement>(`[data-obx-pick="${CSS.escape(pick)}"]`)?.focus();
  } else if (t.dataset?.["obxOpt"] === "format") ui().format = t.value === "json" ? "json" : "csv";
  else if (t.dataset?.["obxOpt"] === "mode") ui().mode = t.value === "ready" ? "ready" : "fields";
  else if (t.id === "obx-file") {
    const file = (t as HTMLInputElement).files?.[0];
    if (!file) return;
    void file.text().then(async (text) => {
      const read = parseResults(text);
      (t as HTMLInputElement).value = "";
      if (read.rows.length === 0) { ui().error = read.problems[0] ?? "The file has no rows with a status of sent or failed."; ui().note = ""; shell.draw(); return; }
      await run({ action: "obx-results", rows: read.rows });
      if (read.problems.length > 0) { ui().problems = read.problems; shell.draw(); }
    });
  }
});

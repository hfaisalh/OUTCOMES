/**
 * project-file-events.ts
 *
 * What it does: the Attach a file button of the Diary and Distributions tabs of the project window (DECISIONS 533): choose a file, file it in the project's own folder of the document store, and put its link in the link box beside the button.
 * Who calls it: app/main.ts (installProjectFileEvents, once). Depends on: the filing rules for what is taken (modules/37-doc-store/filing.ts), app/outcomes/outcome-change.ts for the request, and the page state for the link that comes back.
 * Data flow: a press -> the file chooser -> { action: "pjf-upload", projectId, label, date, name, mime, base64 } -> the link comes back and is put in the box. The window is not drawn again, so what was typed stays.
 *
 * Rules:
 * - Rule: a file of a kind or size that is not taken is refused before it is sent, in words, beside the button.
 * - Rule: the link is saved only when the update or the distribution is added. A file attached and then not used stays in the store, harmlessly.
 */

import { MAX_THROUGH_BYTES, uploadRefusal } from "../../modules/37-doc-store/filing";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { state } from "../state";

// Whether a file can be attached: the store is switched on and its key is on the host.
export const canAttach = (): boolean => state.docStore?.settings.enabled === true && state.docStore.host.secretFound === true;
const asBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, "")); r.onerror = () => reject(new Error("The file could not be read.")); r.readAsDataURL(file); });

async function attach(button: HTMLElement, file: File): Promise<void> {
  const into = document.getElementById(button.dataset["into"] ?? "") as HTMLInputElement | null, said = document.getElementById(button.dataset["said"] ?? "");
  const say = (words: string): void => { if (said) said.textContent = words; };
  const refusal = uploadRefusal(file.name, file.size, MAX_THROUGH_BYTES);
  if (refusal) return say(refusal);
  let base64 = "";
  try { base64 = await asBase64(file); } catch { return say("The file could not be read."); }
  const was = button.textContent;
  button.textContent = "Filing…"; button.setAttribute("disabled", "");
  const date = (document.getElementById(button.dataset["date"] ?? "") as HTMLInputElement | null)?.value ?? "";
  const place = (document.getElementById(button.dataset["place"] ?? "") as HTMLInputElement | null)?.value.trim() ?? "";
  state.projectFile = null;
  await outcomeChange({ action: "pjf-upload", projectId: state.projectWin.id, label: `${button.dataset["label"] ?? "Evidence"}${place ? ` ${place}` : ""}`, date, name: file.name, mime: file.type, base64 }, true);
  button.textContent = was; button.removeAttribute("disabled");
  const filed = state.projectFile as { link: string; name: string } | null;
  if (lastError() !== "" || !filed) return say(lastError() || "The file was not filed. Try again.");
  if (into) into.value = filed.link;
  say(`Filed as "${filed.name}". Its link is in the box.`);
}

export function installProjectFileEvents(): void {
  document.addEventListener("click", (e) => {
    const button = (e.target as HTMLElement).closest?.("[data-pjf=attach]") as HTMLElement | null;
    if (!button || button.dataset?.["pjf"] !== "attach" || !state.projectWin.open) return;
    const chooser = document.createElement("input");
    chooser.type = "file"; chooser.accept = ".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.csv,.txt,.odt,.ods";
    chooser.addEventListener("change", () => { const file = chooser.files?.[0]; if (file) void attach(button, file); });
    chooser.click();
  });
}

/**
 * currency-field.ts
 *
 * What it does: makes any currency box a checked, searchable list (DECISIONS 488). A box marked data-currency offers every currency as the person
 * types (by code or by name), and refuses text that is not a currency.
 * Who calls it: app/main.ts calls `installCurrencyFields()` once. A form only writes `data-currency` on its input. Depends on: the currency list (modules/20-platform/currencies.ts) and the toast.
 * Data flow: on first use the list is added to the page once and every currency box points at it. On leaving a box its text is tidied (capitals) and checked.
 *
 * Rules:
 * - Rule: an empty box is allowed here. Whether a currency is needed is the form's own rule.
 * - Rule: text that is not a currency is not kept: the box goes back to what it held, and a message says why. So a wrong code can never be saved.
 */

import { CURRENCIES, isCurrency, tidyCurrency } from "../../modules/20-platform/currencies";
import { toastFor } from "./toast";

const LIST = "all-currencies";

// The list every box shares, added to the page once.
function ensureList(doc: Document): void {
  if (doc.getElementById(LIST)) return;
  const dl = doc.createElement("datalist");
  dl.id = LIST;
  dl.innerHTML = CURRENCIES.map(([code, name]) => `<option value="${code}" label="${code}  ${name}">${name}</option>`).join("");
  doc.body.appendChild(dl);
}
const box = (t: EventTarget | null): HTMLInputElement | null => ((t as HTMLElement | null)?.matches?.("input[data-currency]") ? (t as HTMLInputElement) : null);

export function installCurrencyFields(): void {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc?.addEventListener) return;
  doc.addEventListener("focusin", (e) => {
    const input = box(e.target);
    if (!input) return;
    ensureList(doc);
    input.setAttribute("list", LIST);
    input.removeAttribute("maxlength"); // a name may be typed to find its code
    input.dataset["was"] = isCurrency(tidyCurrency(input.value)) ? tidyCurrency(input.value) : "";
  });
  doc.addEventListener("change", (e) => {
    const input = box(e.target);
    if (!input) return;
    const code = tidyCurrency(input.value);
    if (code === "" || isCurrency(code)) { input.value = code; input.dataset["was"] = code; input.removeAttribute("aria-invalid"); return; }
    toastFor(`Cannot use "${input.value.trim().slice(0, 20)}": choose a currency from the list, for example GBP or PKR.`);
    input.value = input.dataset["was"] ?? "";
    input.setAttribute("aria-invalid", "true");
  }, true);
}

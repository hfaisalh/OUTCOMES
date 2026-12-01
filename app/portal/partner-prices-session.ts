/**
 * partner-prices-session.ts
 *
 * What it does: sends a partner's answer to a price request (DECISIONS 414): its price, or Decline. Nothing else can be changed from here.
 * Who calls it: app/portal/partner-session.ts (Send my price, Decline). Pressing Enter in a price box presses Send my price (the listener below). Depends on: the partner API and the partner screen state.
 * Data flow: the price or Decline -> prq-answer -> the fresh slice back -> the screen drawn again with the message.
 */

import type { PartnerSlice } from "../../modules/13-partner-portal/scope";
import { partnerAnswer } from "../shared/api";
import { partnerUi } from "./partner-state";

export const prqUi = { error: "" };

export async function answerPrice(body: Record<string, unknown>, apply: (s: PartnerSlice) => void): Promise<void> {
  try {
    const { message, ...slice } = await partnerAnswer({ action: "prq-answer", ...body });
    apply(slice as PartnerSlice);
    partnerUi.message = message ?? "";
    prqUi.error = "";
  } catch (e) {
    prqUi.error = e instanceof Error ? e.message : "Could not send your answer.";
  }
}

// Builds the answer from the button pressed: Decline, or the price and note typed in its form.
export function priceBody(action: string, el: HTMLElement): Record<string, unknown> {
  const base = { id: el.dataset["id"] ?? "", lineId: el.dataset["line"] ?? "" };
  if (action === "pt-prq-decline") return { ...base, decline: true };
  const form = el.closest("form");
  const val = (n: string) => (form?.querySelector<HTMLInputElement>(`[name="${n}"]`)?.value ?? "").trim();
  return { ...base, price: Number(val("price")), note: val("note") };
}

// Rule: Enter in a price box sends the price instead of reloading the page.
const page = (globalThis as { document?: Document }).document;
page?.addEventListener("submit", (e) => {
  const form = (e.target as HTMLElement).closest?.("form[data-prq]");
  if (!form) return;
  e.preventDefault();
  form.querySelector<HTMLElement>('[data-action="pt-prq-send"]')?.click();
});

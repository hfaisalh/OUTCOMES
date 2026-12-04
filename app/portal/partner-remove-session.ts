/**
 * partner-remove-session.ts
 *
 * What it does: what happens when a partner removes a beneficiary it entered (DECISIONS 508): reading the reason, asking "are you sure", sending the request, and saying a refusal inside the block.
 * Who calls it: app/portal/partner-session.ts, for the "pt-ben-remove" button of the beneficiary form. Depends on: the shared question (app/shared/ask.ts), the partner's server call and state.
 * Data flow: the reason and note typed in the form -> the question -> { action: "ben-remove", id, reason, note } -> the partner's new slice, and the form closes.
 */

import { askSure } from "../shared/ask";
import type { PartnerSlice } from "../../modules/13-partner-portal/scope";
import { partnerAnswer } from "../shared/api";
import { partnerUi } from "./partner-state";

export async function removeBeneficiaryAction(apply: (s: PartnerSlice) => void): Promise<void> {
  const form = partnerUi.form;
  if (!form?.id) return;
  const val = (i: string): string => (document.getElementById(i) as HTMLInputElement | null)?.value ?? "";
  const say = (t: string): void => { const box = document.getElementById("pe-rm-error"); if (box) box.textContent = t; };
  const reason = val("pe-rm-reason"), note = val("pe-rm-note").trim();
  // The two checks the server makes too, said here first so nothing is sent for a form that is not filled in.
  if (reason === "") return say("Choose why the record is being removed.");
  if (reason === "other" && note === "") return say("Say the reason in a few words.");
  const name = form.values["name"] || form.id;
  // Not the shared removal question: this one can be undone, because the record is kept.
  if (!(await askSure(`Remove ${name} (${form.id}) from your lists? They can no longer be enrolled or supported. The record and its history are kept by the organisation.`, "Remove from the lists"))) return;
  try {
    const { message, ...slice } = await partnerAnswer({ action: "ben-remove", id: form.id, reason, note });
    apply(slice as PartnerSlice);
    partnerUi.message = message ?? "";
    partnerUi.form = null;
  } catch (e) {
    // The form is redrawn after every action, so the refusal is kept on the form and shown at its foot.
    partnerUi.form = { ...form, error: e instanceof Error ? e.message : "Could not remove it." };
  }
}

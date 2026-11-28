/**
 * partner-agreement-session.ts
 *
 * What it does: what happens when a partner approves or declines an agreement (DECISIONS 343): approving in one press, and declining with a reason that is kept and sent to MWF.
 * Who calls it: app/portal/partner-session.ts, for data-action values that start with "pt-agr-". Depends on: the partner answer call (api.ts) and the state in partner-state.ts.
 * Data flow: Decline opens a reason box in partnerUi.agrDeclining. Send sends agr-decline with the reason, Approve sends agr-approve. On success the fresh slice is applied; on a refusal the message says why and the box stays.
 */

import { partnerAnswer } from "../shared/api";
import { partnerUi } from "./partner-state";
import type { PartnerSlice } from "../../modules/13-partner-portal/scope";

export async function agreementAction(action: string, el: HTMLElement, apply: (s: PartnerSlice) => void): Promise<void> {
  const id = el.dataset["id"] ?? "";
  if (action === "pt-agr-decline") { partnerUi.agrDeclining = id; partnerUi.error = ""; return; }
  if (action === "pt-agr-decline-cancel") { partnerUi.agrDeclining = ""; partnerUi.error = ""; return; }
  const body = action === "pt-agr-approve" ? { action: "agr-approve", id } : { action: "agr-decline", id, reason: (document.getElementById("pt-agr-reason") as HTMLTextAreaElement | null)?.value ?? "" };
  try {
    const { message, ...slice } = await partnerAnswer(body);
    apply(slice as PartnerSlice);
    partnerUi.message = message ?? "";
    partnerUi.agrDeclining = "";
  } catch (e) {
    partnerUi.error = e instanceof Error ? e.message : "Could not save your answer.";
  }
}

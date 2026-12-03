/**
 * actions.ts
 *
 * What it does: the requests the agreements screens make, applied by one pure function so the server and the tests behave the same (DECISIONS 343). MWF's side: agr-create, agr-edit, agr-send (MWF approves and sends it to the partner), agr-withdraw, agr-remove. The partner's side: agr-approve and agr-decline.
 * Who calls it: the server (outcomes-handler.ts for MWF, partner-handler.ts for a partner), which checks the permission first. Depends on: agreements.ts. Pure: no database, no screen.
 */
import { createAgreement, editAgreement, orgApprove, partnerApprove, partnerDecline, removeDraft, withdraw, type Agreements } from "./agreements.js";

export type Side = { side: "org"; name: string } | { side: "partner"; name: string; partnerId: string };
export type ActionResult = { value: Agreements; message: string; id?: string } | { error: string };
export const ORG_ACTIONS = ["agr-create", "agr-edit", "agr-send", "agr-withdraw", "agr-remove"] as const;
export const PARTNER_ACTIONS = ["agr-approve", "agr-decline"] as const;

// Returns null for a request that is not about agreements, or is not open to that side.
export function applyAgreementAction(ag: Agreements, body: Record<string, unknown>, who: Side, at: string): ActionResult | null {
  const action = String(body["action"] ?? "");
  const id = typeof body["id"] === "string" ? body["id"] : "";
  const wrap = (r: { value: Agreements } | { error: string }, message: string): ActionResult => ("error" in r ? r : { value: r.value, message });
  if (who.side === "org" && (ORG_ACTIONS as readonly string[]).includes(action)) {
    switch (action) {
      case "agr-create": { const r = createAgreement(ag, { partnerId: String(body["partnerId"] ?? ""), from: String(body["from"] ?? ""), rates: Array.isArray(body["rates"]) ? (body["rates"] as never) : [], note: String(body["note"] ?? ""), ...(typeof body["revises"] === "string" && body["revises"] ? { revises: body["revises"] } : {}), dropOk: body["dropOk"] === true }, who.name, at); return "error" in r ? r : { value: r.value.agreements, message: `Draft ${r.value.id} made.`, id: r.value.id }; }
      case "agr-edit": return wrap(editAgreement(ag, id, { from: String(body["from"] ?? ""), rates: Array.isArray(body["rates"]) ? (body["rates"] as never) : [], note: String(body["note"] ?? ""), dropOk: body["dropOk"] === true }, who.name), "Agreement saved.");
      case "agr-send": return wrap(orgApprove(ag, id, who.name, at), "Approved by the organisation and sent to the partner. It is active when the partner approves it too.");
      case "agr-withdraw": return wrap(withdraw(ag, id), "Taken back to a draft.");
      default: return wrap(removeDraft(ag, id), "Draft removed.");
    }
  }
  if (who.side === "partner" && (PARTNER_ACTIONS as readonly string[]).includes(action)) {
    if (action === "agr-approve") return wrap(partnerApprove(ag, id, who.partnerId, who.name, at), "You approved the agreement. It is active from its start day.");
    return wrap(partnerDecline(ag, id, who.partnerId, who.name, at, body["reason"]), "You declined the agreement. The organisation will put it right and send it again.");
  }
  return null;
}

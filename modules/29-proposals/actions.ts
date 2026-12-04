/**
 * actions.ts
 *
 * What it does: every request the Proposals screens make (prp-*) and the partner's answer to a price request (prq-answer), applied by one pure function so the server and the demo behave the same (DECISIONS 414).
 * Who calls it: the server (modules/00-platform/outcomes/proposals.ts for MWF, partner-handler.ts for a partner) and app/outcomes/demo-change.ts. Depends on: the rules in this folder. Pure: no database, no screen.
 * Data flow: the proposals, the request and who asks in; the new proposals, a message, and the releases (feed lines for the import to turn into work orders) out.
 *
 * Rule: after a funder approves a version, or a payment is recorded, every tranche that is now due releases at once (release.ts), so nobody has to remember to do it.
 */

import { sendVersion, recordDecision } from "./approval.js";
import { closeProposal } from "./close-out.js";
import { addFunder, editFunder, removeCatalogueItem, setCatalogueItem } from "./funders.js";
import { addLine, closeLine, createProposal, editDetails, proposalOf, removeLine } from "./proposals.js";
import { answerQuote, choosePartner, requestQuotes } from "./quotes.js";
import { dueToRelease, releaseTranche, type Release } from "./release.js";
import { addTranche, markMilestone, recordPayment, removeTranche } from "./terms.js";
import { acceptArrival, attachWaiting } from "./arrivals.js";
import { ORG_WORDS, possibleMatch } from "../33-look-alike/look-alike.js";
import type { Proposals } from "./types.js";

export type Who = { side: "org"; name: string; canApprove: boolean } | { side: "partner"; name: string; partnerId: string };
export type ProposalResult = { value: Proposals; message: string; releases: Release[]; id?: string } | { error: string };
export const isProposalAction = (a: unknown): boolean => typeof a === "string" && (a.startsWith("prp-") || a === "prq-answer");
// Rule: recording the funder's answer, releasing by hand and closing are a manager's (the approve permission); everything else needs the settings permission.
export const MANAGER_ACTIONS = ["prp-decide", "prp-release", "prp-close"];

const s = (b: Record<string, unknown>, k: string): string => (typeof b[k] === "string" ? (b[k] as string) : "");
const list = (b: Record<string, unknown>, k: string): string[] => (Array.isArray(b[k]) ? (b[k] as unknown[]).map(String) : []);

// Releases every tranche of a proposal that is now due, in order.
function releaseDue(ps: Proposals, id: string, by: string, at: string): { value: Proposals; releases: Release[] } {
  // Rule (DECISIONS 505): a payment that came before its payment term pays the term once it is agreed.
  const waited = attachWaiting(proposalOf(ps, id)!);
  let value: Proposals = { ...ps, records: ps.records.map((x) => (x.id === id ? waited : x)) };
  const releases: Release[] = [];
  for (const t of dueToRelease(proposalOf(value, id)!)) {
    const day = t.trigger === "payment" ? (proposalOf(value, id)!.payments.find((x) => x.trancheId === t.id)?.date ?? at.slice(0, 10)) : at.slice(0, 10);
    const r = releaseTranche(value, id, t.id, day, by, at);
    if ("error" in r) continue;
    value = r.value.proposals;
    releases.push(r.value);
  }
  return { value, releases };
}

// Rule (DECISIONS 417): the funder answers on its own screen. Only its own proposal, only while a version is with it. Approving releases what is due, exactly as when MWF records the answer.
export function applyFunderDecision(ps: Proposals, funderId: string, id: string, approve: boolean, note: unknown, by: string, at: string): ProposalResult {
  const p = proposalOf(ps, id);
  if (!p || p.funderId !== funderId) return { error: "That proposal was not found." };
  const r = recordDecision(ps, id, approve, note, `${by} (funder)`, at);
  if ("error" in r) return r.error === "Send it to the funder first." ? { error: "There is nothing waiting for your approval on this proposal." } : r;
  if (!approve) return { value: r.value, message: "You declined it. The organisation has been told and will put it right.", releases: [] };
  const due = releaseDue(r.value, id, `${by} (funder)`, at);
  return { value: due.value, message: "Thank you: you approved it.", releases: due.releases };
}

export function applyProposalAction(ps: Proposals, b: Record<string, unknown>, who: Who, at: string, partnerName: (id: string) => string = (id) => id): ProposalResult | null {
  const action = s(b, "action"), id = s(b, "id");
  const plain = (r: { value: Proposals } | { error: string }, message: string): ProposalResult => ("error" in r ? r : { value: r.value, message, releases: [] });
  if (who.side === "partner") {
    if (action !== "prq-answer") return null;
    return plain(answerQuote(ps, id, s(b, "lineId"), who.partnerId, { price: b["price"], currency: b["currency"], note: b["note"], decline: b["decline"] }, who.name, at), b["decline"] === true ? "You declined to price it." : "Your price was sent to the organisation. This is not an order: wait for the work to reach you in a batch.");
  }
  if (!action.startsWith("prp-")) return null;
  if (MANAGER_ACTIONS.includes(action) && !who.canApprove) return { error: "Only a manager can do this." };
  switch (action) {
    // Rule (DECISIONS 461): a new or renamed funder whose name looks like another is asked about first. "It is a different one" (allowSimilar) saves it.
    case "prp-funder-add": { const ask = b["allowSimilar"] === true ? "" : possibleMatch("funder", String(b["name"] ?? ""), ps.funders, "", ORG_WORDS); if (ask !== "") return { error: ask }; const r = addFunder(ps, { name: b["name"], currency: b["currency"] }); return "error" in r ? r : { value: r.value.proposals, message: "Funder added.", releases: [], id: r.value.id }; }
    case "prp-funder-edit": { const ask = b["allowSimilar"] === true ? "" : possibleMatch("funder", String(b["name"] ?? ""), ps.funders, s(b, "funderId"), ORG_WORDS); if (ask !== "") return { error: ask }; return plain(editFunder(ps, s(b, "funderId"), { name: b["name"], currency: b["currency"], contacts: b["contacts"], crmCatalogueId: b["crmCatalogueId"] }), "Funder saved."); }
    case "prp-cat-set": return plain(setCatalogueItem(ps, s(b, "funderId"), { itemId: b["itemId"], itemName: b["itemName"], price: b["price"] }), "Price saved in the funder's catalogue.");
    case "prp-cat-remove": return plain(removeCatalogueItem(ps, s(b, "funderId"), s(b, "itemId")), "Taken out of the catalogue.");
    case "prp-create": { const r = createProposal(ps, { name: b["name"], funderId: b["funderId"], start: b["start"], end: b["end"], id: b["proposalId"] }, who.name, at); return "error" in r ? r : { value: r.value.proposals, message: `Proposal ${r.value.id} made.`, releases: [], id: r.value.id }; }
    case "prp-edit": return plain(editDetails(ps, id, { name: b["name"], start: b["start"], end: b["end"] }, who.name, at), "Saved.");
    case "prp-line-add": { const r = addLine(ps, id, { itemId: b["itemId"], qty: b["qty"], kind: b["kind"], months: b["months"], price: b["price"] }, who.name, at); return "error" in r ? r : { value: r.value.proposals, message: "Line added.", releases: [] }; }
    case "prp-line-remove": return plain(removeLine(ps, id, s(b, "lineId"), who.name, at), "Line taken out.");
    case "prp-line-close": return plain(closeLine(ps, id, s(b, "lineId"), b["reason"], who.name, at), "Line closed in the amendment. Send the amendment to the funder.");
    case "prp-send": return plain(sendVersion(ps, id, who.name, at), "Sent to the funder. Record their answer when it comes.");
    case "prp-decide": {
      const approve = b["approve"] === true;
      const r = recordDecision(ps, id, approve, b["note"], who.name, at);
      if ("error" in r) return r;
      if (!approve) return { value: r.value, message: "Recorded as declined. Put it right and send it again.", releases: [] };
      const due = releaseDue(r.value, id, who.name, at);
      return { value: due.value, message: `Recorded as approved by the funder.${due.releases.length ? ` ${due.releases.map((x) => x.text).join(" ")}` : ""}`, releases: due.releases };
    }
    case "prp-tranche-add": { const r = addTranche(ps, id, { label: b["label"], amount: b["amount"], trigger: b["trigger"], milestone: b["milestone"], releases: b["releases"] }, who.name, at); return "error" in r ? r : { value: r.value.proposals, message: "Payment term added.", releases: [] }; }
    case "prp-tranche-remove": return plain(removeTranche(ps, id, s(b, "trancheId"), who.name, at), "Payment term taken out.");
    case "prp-milestone": return plain(markMilestone(ps, id, s(b, "trancheId"), who.name, at), "Milestone marked as met. Ask the funder for the payment.");
    case "prp-pay": {
      const r = recordPayment(ps, id, { date: b["date"], amount: b["amount"], ref: b["ref"], source: b["source"], giftKey: b["giftKey"] }, who.name, at);
      if ("error" in r) return r;
      const due = releaseDue(r.value.proposals, id, who.name, at);
      return { value: due.value, message: `Payment recorded. ${r.value.note}${due.releases.length ? ` ${due.releases.map((x) => x.text).join(" ")}` : ""}`, releases: due.releases };
    }
    // Rule (DECISIONS 505): a funder payment from the CRM is counted on a proposal by a person, then releases what its payment term says, like any payment.
    case "prp-arrival": {
      const r = acceptArrival(ps, s(b, "arrivalId"), id, who.name, at);
      if ("error" in r) return r;
      const due = releaseDue(r.value.proposals, id, who.name, at);
      return { value: due.value, message: `Counted as a payment of ${id}. ${r.value.note}${due.releases.length ? ` ${due.releases.map((x) => x.text).join(" ")}` : ""}`, releases: due.releases };
    }
    case "prp-release": { const r = releaseTranche(ps, id, s(b, "trancheId"), at.slice(0, 10), who.name, at, true); return "error" in r ? r : { value: r.value.proposals, message: r.value.text, releases: [r.value] }; }
    case "prp-quote-ask": { const r = requestQuotes(ps, id, list(b, "lineIds"), list(b, "partnerIds"), who.name, at); return "error" in r ? r : { value: r.value.proposals, message: `${r.value.asked} price request${r.value.asked === 1 ? "" : "s"} sent. Partners see them as price requests, not orders.`, releases: [] }; }
    case "prp-choose": { const pid = s(b, "partnerId"); const r = choosePartner(ps, id, s(b, "lineId"), pid, partnerName(pid), who.name, at); return "error" in r ? r : { value: r.value.proposals, message: r.value.warning || "Partner chosen.", releases: [] }; }
    case "prp-close": return plain(closeProposal(ps, id, { actuals: b["actuals"], underspend: b["underspend"], amount: b["amount"], movedTo: b["movedTo"], note: b["note"] }, who.name, at), "Proposal closed.");
    default: return { error: "That request is not understood." };
  }
}

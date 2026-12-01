/**
 * sample.ts
 *
 * What it does: an invented funder and proposal for the tests and examples of this module (DECISIONS 414). Nothing here is real.
 * Who calls it: the tests in modules/29-proposals. Depends on: actions.ts and types.ts.
 * Data flow: nothing in; a ready-made set of proposals out, at a chosen stage.
 */

import { applyProposalAction, type ProposalResult, type Who } from "./actions.js";
import { emptyProposals, type Proposals } from "./types.js";

export const STAFF: Who = { side: "org", name: "Sample Manager", canApprove: true };
export const AT = "2027-01-10T09:00:00.000Z";

// Runs one request and fails loudly if it did not work, so a test reads as a list of steps.
export function step(ps: Proposals, body: Record<string, unknown>, who: Who = STAFF): Extract<ProposalResult, { value: Proposals }> {
  const r = applyProposalAction(ps, body, who, AT);
  if (!r || "error" in r) throw new Error(`${String(body["action"])}: ${r ? r.error : "not handled"}`);
  return r;
}

// Sample Foundation (GBP) with a catalogue of three items, and proposal P-0001 with a pump line and a sponsorship line, not yet sent.
export function sampleDraft(): Proposals {
  let ps = step(emptyProposals(), { action: "prp-funder-add", name: "Sample Foundation", currency: "GBP" }).value;
  for (const [itemId, itemName, price] of [["PUMP", "Small Pump", 150], ["ORPH", "Orphan Sponsorship", 30], ["CAMP", "Medical Camp", 900]] as const) ps = step(ps, { action: "prp-cat-set", funderId: "FND-0001", itemId, itemName, price }).value;
  ps = step(ps, { action: "prp-create", name: "Water and care, Sindh", funderId: "FND-0001", start: "2027-02-01", end: "2028-01-31" }).value;
  ps = step(ps, { action: "prp-line-add", id: "P-0001", itemId: "PUMP", qty: 40, kind: "once" }).value;
  ps = step(ps, { action: "prp-line-add", id: "P-0001", itemId: "ORPH", qty: 10, kind: "living", months: 12 }).value;
  return ps;
}

// The same, with two payment terms, approved by the funder and with partners chosen: ready for its first payment.
export function sampleApproved(): Proposals {
  let ps = sampleDraft();
  ps = step(ps, { action: "prp-tranche-add", id: "P-0001", label: "First payment", amount: 3600, trigger: "payment", releases: [{ lineId: "L1", qty: 20 }, { lineId: "L2", qty: 6 }] }).value;
  ps = step(ps, { action: "prp-tranche-add", id: "P-0001", label: "Second payment", amount: 4800, trigger: "payment", milestone: "20 pumps installed", releases: [{ lineId: "L1", qty: 20 }, { lineId: "L2", qty: 6 }] }).value;
  ps = step(ps, { action: "prp-send", id: "P-0001" }).value;
  ps = step(ps, { action: "prp-decide", id: "P-0001", approve: true }).value;
  ps = step(ps, { action: "prp-choose", id: "P-0001", lineId: "L1", partnerId: "PRT-B" }).value;
  return step(ps, { action: "prp-choose", id: "P-0001", lineId: "L2", partnerId: "PRT-C" }).value;
}

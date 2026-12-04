/**
 * sample-funders.ts
 *
 * What it does: the invented funder scenarios of a sandbox (DECISIONS 415): two funders and four proposals at different stages, made with the same rules staff use, so a tester can see every step of Proposals.
 *   SAMPLE-P1 Water and care: approved, partners chosen by price, first payment received and released (pumps and sponsored children), second payment waiting for its milestone, an amendment (5 more pumps) waiting for the funder's approval, and a partner asked to price those pumps who has not answered yet.
 *   SAMPLE-P2 Medical camps: with the funder; partners asked for prices, one answered, one declined.
 *   SAMPLE-P3 Annual agreement 2027: a sister entity in its own currency (CAD), still a draft.
 *   SAMPLE-P4 Medical camp pilot: approved by the funder on its own screen, delivered and closed, with leftover money moved to SAMPLE-P1.
 * Who calls it: modules/00-platform/outcomes/sample.ts (load and remove). Depends on: actions.ts and types.ts. Pure: no database, no screen.
 * Data flow: the items and the sample partners in; the proposals with the funders added, and the releases (to be made into work orders), out.
 *
 * Rules:
 * - Rule: every sample funder's name starts with "Sample Supporter", so the work orders its proposals release are sample gifts: the sample scenario and the removal treat them like every other sample gift.
 * - Rule: sample proposals have fixed ids (SAMPLE-P1...), so loading again replaces them instead of adding more, and removing finds them.
 * - Rule: nothing here touches a real funder or proposal.
 */

import { applyFunderDecision, applyProposalAction, type Who } from "./actions.js";
import type { Release } from "./release.js";
import type { Proposals } from "./types.js";

export const SAMPLE_FUNDER_PREFIX = "Sample Supporter";
export const isSampleProposalId = (id: string): boolean => id.startsWith("SAMPLE-P");

// Takes every sample funder and sample proposal out, leaving the real ones exactly as they were.
export function withoutSampleFunders(ps: Proposals): Proposals {
  const funders = ps.funders.filter((f) => !f.name.startsWith(SAMPLE_FUNDER_PREFIX));
  const kept = new Set(funders.map((f) => f.id));
  return { ...ps, funders, records: ps.records.filter((p) => !isSampleProposalId(p.id) && kept.has(p.funderId)), ...(ps.arrivals ? { arrivals: ps.arrivals.filter((a) => kept.has(a.funderId)) } : {}) };
}

// Finds a sample item by words in its name, so the scenario works with whatever items the sample gifts have.
function pick(items: { id: string; name: string }[], words: string[], not: Set<string>): { id: string; name: string } | undefined {
  const free = items.filter((i) => !not.has(i.id));
  for (const w of words) { const hit = free.find((i) => i.name.toLowerCase().includes(w)); if (hit) return hit; } // the first word wins, so "small pump" is preferred to any pump
  return free[0];
}

export function buildSampleProposals(start: Proposals, input: { items: { id: string; name: string }[]; partnerIds: string[]; today: string; at: string; canDeliver?: (partnerId: string, itemId: string) => boolean }): { value: Proposals; releases: Release[] } | { error: string } {
  const staff: Who = { side: "org", name: "Sample data", canApprove: true };
  const releases: Release[] = [];
  let ps = withoutSampleFunders(start);
  const used = new Set<string>();
  const take = (words: string[]) => { const i = pick(input.items, words, used); if (i) used.add(i.id); return i; };
  const pump = take(["small pump", "pump", "well", "water"]), orphan = take(["orphan", "sponsor"]), camp = take(["camp", "medical", "health"]), hifz = take(["hifz", "school", "student"]);
  if (!pump || !orphan || !camp || !hifz) return { error: "The sample needs at least four items on the sample gifts." };
  if (input.partnerIds.length === 0) return { error: "Load the sample partners first." };
  // Rule: each line goes to sample partners that can deliver its item (active, approved, delivering it), so the scenario can assign the released gifts. Without such a partner, any sample partner.
  const able = (itemId: string): string[] => { const ok = input.partnerIds.filter((id) => input.canDeliver?.(id, itemId) ?? true); return ok.length ? ok : input.partnerIds; };
  const two = (itemId: string): [string, string] => { const a = able(itemId); return [a[0]!, a[1] ?? a[0]!]; };
  let error = "";
  const go = (body: Record<string, unknown>, who: Who = staff): void => {
    if (error) return;
    const r = applyProposalAction(ps, body, who, input.at);
    if (!r || "error" in r) { error = `${String(body["action"])}: ${r ? r.error : "not handled"}`; return; }
    ps = r.value;
    releases.push(...r.releases);
  };
  const partner = (id: string): Who => ({ side: "partner", name: "Sample partner", partnerId: id });
  const fund = (n: number) => ps.funders.find((f) => f.name === [`${SAMPLE_FUNDER_PREFIX} Foundation`, `${SAMPLE_FUNDER_PREFIX} Trust Canada`, `${SAMPLE_FUNDER_PREFIX} Relief Fund`][n])?.id ?? "";
  const ago = (days: number) => new Date(Date.parse(`${input.today}T00:00:00Z`) - days * 86400000).toISOString().slice(0, 10);

  // --- The funders and their price lists ---
  go({ action: "prp-funder-add", name: `${SAMPLE_FUNDER_PREFIX} Foundation`, currency: "GBP" });
  go({ action: "prp-funder-edit", funderId: fund(0), name: `${SAMPLE_FUNDER_PREFIX} Foundation`, currency: "GBP", contacts: `${SAMPLE_FUNDER_PREFIX} Foundation Finance Office` });
  for (const [item, price] of [[pump, 150], [orphan, 30], [camp, 900], [hifz, 40]] as const) go({ action: "prp-cat-set", funderId: fund(0), itemId: item.id, itemName: item.name, price });
  go({ action: "prp-funder-add", name: `${SAMPLE_FUNDER_PREFIX} Trust Canada`, currency: "CAD", allowSimilar: true }); // a different funder, although its name looks like the first (DECISIONS 461)
  for (const [item, price] of [[pump, 260], [orphan, 55]] as const) go({ action: "prp-cat-set", funderId: fund(1), itemId: item.id, itemName: item.name, price });

  // --- SAMPLE-P1: in delivery, with an amendment in draft ---
  go({ action: "prp-create", proposalId: "SAMPLE-P1", name: "Water and care, Sindh", funderId: fund(0), start: ago(60), end: ago(-300) });
  go({ action: "prp-line-add", id: "SAMPLE-P1", itemId: pump.id, qty: 10, kind: "once" });
  go({ action: "prp-line-add", id: "SAMPLE-P1", itemId: orphan.id, qty: 4, kind: "living", months: 12 });
  go({ action: "prp-tranche-add", id: "SAMPLE-P1", label: "First payment", amount: 1470, trigger: "payment", releases: [{ lineId: "L1", qty: 5 }, { lineId: "L2", qty: 6 }] });
  go({ action: "prp-tranche-add", id: "SAMPLE-P1", label: "Second payment", amount: 1470, trigger: "payment", milestone: "5 pumps installed", releases: [{ lineId: "L1", qty: 5 }, { lineId: "L2", qty: 6 }] });
  const [pumpA, pumpB] = two(pump.id), [orphA] = two(orphan.id);
  go({ action: "prp-quote-ask", id: "SAMPLE-P1", lineIds: ["L1"], partnerIds: [...new Set([pumpA, pumpB])] });
  go({ action: "prp-quote-ask", id: "SAMPLE-P1", lineIds: ["L2"], partnerIds: [orphA] });
  go({ action: "prq-answer", id: "SAMPLE-P1", lineId: "L1", price: 120 }, partner(pumpA));
  if (pumpB !== pumpA) go({ action: "prq-answer", id: "SAMPLE-P1", lineId: "L1", price: 135 }, partner(pumpB));
  go({ action: "prq-answer", id: "SAMPLE-P1", lineId: "L2", price: 26 }, partner(orphA));
  go({ action: "prp-send", id: "SAMPLE-P1" });
  go({ action: "prp-decide", id: "SAMPLE-P1", approve: true });
  go({ action: "prp-choose", id: "SAMPLE-P1", lineId: "L1", partnerId: pumpA });
  go({ action: "prp-choose", id: "SAMPLE-P1", lineId: "L2", partnerId: orphA });
  go({ action: "prp-pay", id: "SAMPLE-P1", date: ago(20), amount: 1470, ref: "Bank transfer 1", source: "manual" });
  go({ action: "prp-line-add", id: "SAMPLE-P1", itemId: pump.id, qty: 5, kind: "once" });
  // Rule (DECISIONS 420): the amendment waits for the funder, and a partner has a price request it has not answered yet, so both screens have something to do.
  go({ action: "prp-quote-ask", id: "SAMPLE-P1", lineIds: ["L3"], partnerIds: [pumpB] });
  go({ action: "prp-send", id: "SAMPLE-P1" });

  // --- SAMPLE-P2: with the funder, prices coming in ---
  go({ action: "prp-create", proposalId: "SAMPLE-P2", name: "Medical camps, Punjab", funderId: fund(0), start: ago(-30), end: ago(-120) });
  go({ action: "prp-line-add", id: "SAMPLE-P2", itemId: camp.id, qty: 3, kind: "once" });
  go({ action: "prp-tranche-add", id: "SAMPLE-P2", label: "Full payment", amount: 2700, trigger: "payment", releases: [{ lineId: "L1", qty: 3 }] });
  const [campA, campB] = two(camp.id);
  go({ action: "prp-quote-ask", id: "SAMPLE-P2", lineIds: ["L1"], partnerIds: [...new Set([campA, campB])] });
  go({ action: "prq-answer", id: "SAMPLE-P2", lineId: "L1", price: 980, note: "Includes medicines" }, partner(campA));
  if (campB !== campA) go({ action: "prq-answer", id: "SAMPLE-P2", lineId: "L1", decline: true, note: "No doctors free in those months" }, partner(campB));
  go({ action: "prp-send", id: "SAMPLE-P2" });

  // --- SAMPLE-P3: a sister entity's yearly agreement, in its own currency ---
  go({ action: "prp-create", proposalId: "SAMPLE-P3", name: "Annual agreement 2027", funderId: fund(1), start: `${input.today.slice(0, 4)}-01-01`, end: `${input.today.slice(0, 4)}-12-31` });
  go({ action: "prp-line-add", id: "SAMPLE-P3", itemId: pump.id, qty: 8, kind: "once" });
  go({ action: "prp-line-add", id: "SAMPLE-P3", itemId: orphan.id, qty: 6, kind: "living", months: 12 });

  // --- SAMPLE-P4: a medical camp pilot, approved by the funder itself, delivered and closed, leftover moved to SAMPLE-P1 ---
  go({ action: "prp-create", proposalId: "SAMPLE-P4", name: "Medical camp pilot", funderId: fund(0), start: ago(200), end: ago(30) });
  go({ action: "prp-line-add", id: "SAMPLE-P4", itemId: camp.id, qty: 1, kind: "once" });
  go({ action: "prp-tranche-add", id: "SAMPLE-P4", label: "Single payment", amount: 900, trigger: "approval", releases: [{ lineId: "L1", qty: 1 }] });
  go({ action: "prp-choose", id: "SAMPLE-P4", lineId: "L1", partnerId: campA });
  go({ action: "prp-send", id: "SAMPLE-P4" });
  // The funder approved this one on its own screen, so its history shows the funder's approval.
  if (!error) { const r = applyFunderDecision(ps, fund(0), "SAMPLE-P4", true, "", `${SAMPLE_FUNDER_PREFIX} Foundation Approver`, input.at); if ("error" in r) error = `funder approval: ${r.error}`; else { ps = r.value; releases.push(...r.releases); } }
  go({ action: "prp-pay", id: "SAMPLE-P4", date: ago(190), amount: 900, ref: "Bank transfer", source: "manual" });
  go({ action: "prp-close", id: "SAMPLE-P4", underspend: "moved", amount: 30, movedTo: "SAMPLE-P1", note: "Agreed with the funder by email.", actuals: [{ partnerId: campA, cost: 840, admin: 30, note: "Completion report received" }] });

  // --- Funder payments waiting (DECISIONS 505): each funder has its own CRM price list, and four invented payments arrived on them ---
  // One for each case a person meets: the amount a proposal expects, an amount that fits none, a funder whose only proposal has no payment term yet, and a funder with no proposal at all.
  go({ action: "prp-funder-add", name: `${SAMPLE_FUNDER_PREFIX} Relief Fund`, currency: "USD", allowSimilar: true });
  for (const [n, list, name, contacts] of [[0, "SAMPLE-LIST-1", "Foundation", `${SAMPLE_FUNDER_PREFIX} Foundation Finance Office`], [1, "SAMPLE-LIST-2", "Trust Canada", ""], [2, "SAMPLE-LIST-3", "Relief Fund", ""]] as const) {
    const f = ps.funders.find((x) => x.id === fund(n));
    go({ action: "prp-funder-edit", funderId: fund(n), name: `${SAMPLE_FUNDER_PREFIX} ${name}`, currency: f?.currency ?? "GBP", contacts, crmCatalogueId: list, allowSimilar: true });
  }
  if (!error) {
    const arrival = (id: string, n: number, days: number, amount: number, payer: string) => ({ id, funderId: fund(n), date: ago(days), amount, currency: ps.funders.find((f) => f.id === fund(n))?.currency ?? "", ref: `SAMPLE-ORDER-${id.slice(-1)}`, payer, at: input.at });
    ps = { ...ps, arrivals: [
      arrival("SAMPLE-ARV-1", 0, 2, 1470, `${SAMPLE_FUNDER_PREFIX} Foundation Finance Office`), // what SAMPLE-P1's second payment expects
      arrival("SAMPLE-ARV-2", 0, 1, 500, `${SAMPLE_FUNDER_PREFIX} Foundation`), // fits no payment term: a person chooses the proposal
      arrival("SAMPLE-ARV-3", 1, 3, 2600, `${SAMPLE_FUNDER_PREFIX} Trust Canada`), // its only proposal has no payment term yet: counted, it waits and a breakdown is suggested
      arrival("SAMPLE-ARV-4", 2, 1, 1000, `${SAMPLE_FUNDER_PREFIX} Relief Fund`), // no proposal for this funder yet
    ] };
  }
  return error ? { error } : { value: ps, releases };
}

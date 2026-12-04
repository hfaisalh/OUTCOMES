/**
 * funder-payments.ts
 *
 * What it does: the pick-up's step for funder payments (DECISIONS 505). It takes the gifts bought on a funder's own price list out of the
 * ordinary route (they wait to be counted on a proposal), puts a gift that was moved to a funder's list while already in work in front of
 * a person, and notes on an ordinary gift the price list it was moved from.
 * Who calls it: pickup.ts, once for each pick-up. Depends on: the rules in modules/29-proposals/arrivals.ts. Pure: no database.
 */

import type { FeedLine } from "../01c-crm-connector/feed.js";
import type { ReviewItem, WorkOrder } from "../01c-crm-connector/work-orders.js";
import { takeArrivals } from "../29-proposals/arrivals.js";
import type { Proposals } from "../29-proposals/types.js";
import type { OrgConfig } from "./store.js";

export interface FunderPayments {
  lines: FeedLine[]; // the ordinary gifts: every line that is not a funder payment
  proposals: OrgConfig["proposals"] | null; // the proposals with the new arrivals, or null when nothing changed
  review: ReviewItem[]; // gifts moved to a funder's price list while already in work
  noteMoves: (updated: WorkOrder[]) => WorkOrder[]; // adds "moved from" to a gift whose price list changed
}

export function funderPayments(config: OrgConfig, lines: FeedLine[], existing: WorkOrder[], at: string): FunderPayments {
  const was = new Map(existing.map((w) => [w.key, w.priceListId ?? ""]));
  // Rule: a gift keeps a note of the price list it sat on before it was moved. The first list a gift is seen on is not a move.
  const noteMoves = (updated: WorkOrder[]): WorkOrder[] => updated.map((w) => { const old = was.get(w.key) ?? ""; return old !== "" && (w.priceListId ?? "") !== old ? { ...w, priceListWas: old } : w; });
  const ps = config.proposals as Proposals | undefined;
  if (!ps || !ps.funders.some((f) => (f.crmCatalogueId ?? "") !== "")) return { lines, proposals: null, review: [], noteMoves };
  const got = takeArrivals(ps, lines, new Set(existing.map((w) => w.key)), at);
  const taken = new Set(got.taken);
  // Rule: never changed silently. The gift stays in its work, and a person decides (exclude it and record the payment on the proposal, or leave it).
  const review: ReviewItem[] = got.inWork.map((m) => ({ key: m.lineId, reason: "changed" as const, message: `This gift was moved in the CRM to the price list of the funder ${m.funder}, but it is already in work as an ordinary gift. Nothing was changed. If it is that funder's payment, exclude this gift and record the payment on the funder's proposal.` }));
  return { lines: lines.filter((l) => !taken.has(l.lineId)), proposals: got.changed ? (got.proposals as OrgConfig["proposals"]) : null, review, noteMoves };
}

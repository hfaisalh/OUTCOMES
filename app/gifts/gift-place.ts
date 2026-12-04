/**
 * gift-place.ts
 *
 * What it does: says where a gift is worked on now (DECISIONS 512): the page, and the window on it, where a person can move the gift on. A gift released with no partner goes to Assignment; one waiting for its partner's answer opens its batch on Confirmation; one confirmed goes to Allocate; one allocated opens its Progress window, on the donor report once it is reported and has one.
 * Who calls it: the Gifts list (gifts-page.ts) for the Stage pill and for a row of a list opened from the Dashboard, and the gift window (gift-detail.ts). app/gifts/gift-place-events.ts acts on the click. Depends on: the stage of a gift (gift-allocation.ts) and the Confirmation rows. Pure: a View and a gift in, a place or null out.
 * Data flow: the gift's stage -> a place { page, label, batch or progress key, tab } -> written on a button as data-goto attributes (placeAttrs).
 *
 * Rules:
 * - Rule (DECISIONS 512): a list is a way to the work. A line takes a person to where the gift can be moved on, not only to its details.
 * - Rule: a gift with nothing to do elsewhere (no workflow yet, parked, funding, excluded) has no place: its details are the place.
 */

import { RELEASED_NOTE } from "../../modules/04b-commitments/stage";
import { type GiftRow } from "../../modules/04b-commitments/gifts";
import { rowsOf, type Row } from "../allocation/confirmation-rows";
import { batchId } from "../allocation/confirmation-window";
import { reviewReport } from "../allocation/review-report-tab";
import { esc, type View } from "../shared/pages";
import { giftAllocationKey, stageFor, standingFor } from "./gift-allocation";

// --- Types ---
export interface GiftPlace { page: "assignment" | "confirmation" | "allocate" | "progress"; label: string; batch?: string; progress?: string; tab?: string }
type Where = Parameters<typeof stageFor>[2];

// The Confirmation rows are worked out once for each View, since the list asks for every row.
const answerCache = new WeakMap<View, Map<string, Row>>();
function answerFor(v: View, key: string): Row | undefined {
  let m = answerCache.get(v);
  // Rule: a record the Confirmation rules cannot read (an old one with no date) must never stop the Gifts list from drawing. Such a gift is sent to Allocate.
  if (!m) { try { m = new Map(rowsOf(v).map((r) => [r.key, r])); } catch { m = new Map(); } answerCache.set(v, m); }
  return m.get(key);
}

// --- Where a gift is worked on now ---
export function giftPlace(v: View, g: GiftRow, a: Where): GiftPlace | null {
  const r = stageFor(v, g, a);
  if (r.stage === null || r.stage === "gift") return null;
  if (r.stage === "work-order") return r.note === RELEASED_NOTE ? { page: "assignment", label: "Go to Assignment, to give it a partner" } : null;
  if (r.stage === "assignment") {
    // Rule: until the partner has said yes, the work is in its batch on Confirmation. After that it is on Allocate.
    const c = answerFor(v, giftAllocationKey(g));
    if (c && c.st.state !== "confirmed") return { page: "confirmation", batch: batchId(c.partnerId, c.batch), label: c.st.state === "rejected" ? "Open its batch: the partner rejected it" : "Open its batch, waiting for the partner's answer" };
    return { page: "allocate", label: "Go to Allocate, to give it a beneficiary or an outcome" };
  }
  // Allocated and beyond: the steps are taken in its Progress window.
  const st = standingFor(v, g);
  if (!st?.allocated) return null;
  // Rule: a reported gift opens on its donor report, where it has one to show; otherwise on its steps.
  const reported = (r.stage === "report" || r.stage === "complete" || r.stage === "feedback") && reviewReport(v, st.key) !== null;
  return reported ? { page: "progress", progress: st.key, tab: "report", label: "Open its donor report" } : { page: "progress", progress: st.key, label: r.stage === "review" ? "Open its review" : "Open its progress" };
}

// --- The place as attributes of a button or a row ---
export const placeAttrs = (p: GiftPlace): string => `data-goto="${p.page}"${p.batch ? ` data-goto-batch="${esc(p.batch)}"` : ""}${p.progress ? ` data-goto-prg="${esc(p.progress)}"` : ""}${p.tab ? ` data-goto-tab="${p.tab}"` : ""}`;
// A button that goes there, for the gift window.
export const placeButton = (p: GiftPlace | null): string => (p ? `<button type="button" class="golink" ${placeAttrs(p)}>${esc(p.label)}</button>` : "");

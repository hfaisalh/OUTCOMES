/**
 * outcome-records.ts
 *
 * What it does: builds the Outcomes list (DECISIONS 197): one row for each outcome a gift has created (OUT-0001 and so on), for the benefits where the gift comes first (a pump, a camp) or that have no
 * beneficiary (a mosque). For each it says what was funded, for which project, who delivers it, who gave, how far funded it is, and what the gift did in each of the months shown.
 * Who calls it: app/beneficiaries/outcome-records-page.ts. Depends on: allocation.ts (the Allocation type), implementation.ts (the gift lookup and the month cells), outcomes.ts (monthStatus) and commitments.ts (the Commitment type).
 * Pure functions: no database, no screen, so the rules can be ported to Salesforce (Apex) or another stack.
 *
 * Rules:
 * - Rule: one row for each outcome allocation. A gift for a gift-first or no-beneficiary type creates one outcome (decision 175). One that has ended stays in the list, marked ended, with the reason.
 * - Rule: funded is the units the gift holds out of the units that make one whole outcome (a pump is 1, a house may be more), at most 100. A gift paid in a fixed number of instalments counts only the share paid so far (decision 199).
 * - Rule: the months show what the gift did each month (paid, expected, missed, nothing expected), one slice for each unit of the whole outcome, as on the Beneficiaries list.
 * - Rule: stages after allocation (delivered, confirmed by the partner, reported) are not built yet, so a live outcome says "Allocated".
 * - Rule (DECISIONS 341): gifts that together fund one outcome are one row, with every donor listed, and each live gift fills its own units of the whole in the month pies.
 * Not built yet: recipients (households or lists) for the types that need them.
 */

import type { Commitment } from "../04b-commitments/commitments.js";
import { monthStatus } from "../05-outcomes/outcomes.js";
import { isActive, type Allocation } from "../09-allocation/allocation.js";
import { END_LABEL, type EndReason } from "../09-allocation/end-reasons.js";
import { commitmentOfKey, slotOf, type GiftInfo, type MonthCell, type Slot } from "../07-beneficiaries/implementation.js";
import { needsLook } from "../04b-commitments/commitments.js";

export interface OutcomeRow {
  ref: string; // OUT-0001
  stockId: string; // the parked outcome it took, "" when it was made new from the gift (DECISIONS 209)
  key: string; // the gift (assignment) it came from
  itemId: string;
  giftProjectId: string;
  partnerId: string;
  gift: GiftInfo | undefined;
  parts: number; // the units the gift holds
  whole: number; // the units that make one whole outcome
  funded: number; // 0 to 100
  live: boolean; // false once the allocation has ended
  since: string; // YYYY-MM-DD
  endedOn: string; // "" while live
  why: string; // why it ended, "" while live
  pct: number; // the allocation score: the share of unit-months shown that are paid or expected
  missed: number; // the months shown in which a unit was missed
  cells: MonthCell[];
  contributors: Contributor[]; // every gift that helps fund it, the first being the one that started it (DECISIONS 341)
}

// One gift that helps fund an outcome (DECISIONS 341). A shared outcome has several; an outcome made by one gift has one.
export interface Contributor { key: string; gift: GiftInfo | undefined; parts: number; live: boolean }

export function outcomeRows(a: { allocations: Allocation[]; commitments: Commitment[]; partnerOf: (key: string) => string; whole: (itemId: string) => number; months: string[]; today: string }): OutcomeRow[] {
  // Rule (DECISIONS 341): the allocations that share one reference are one outcome, so gifts that together fund it are one row.
  const groups = new Map<string, Allocation[]>();
  for (const p of a.allocations.filter((x) => x.kind === "outcome")) groups.set(p.outcomeRef, [...(groups.get(p.outcomeRef) ?? []), p]);
  const rows: OutcomeRow[] = [];
  for (const [ref, all] of groups) {
    const list = [...all].sort((x, y) => x.at.localeCompare(y.at) || x.key.localeCompare(y.key));
    const first = list[0] as Allocation;
    const whole = Math.max(1, a.whole(first.itemId));
    const liveOnes = list.filter(isActive);
    const live = liveOnes.length > 0;
    const counted = live ? liveOnes : list; // an outcome that has ended shows what it had
    const withCommitment = (p: Allocation) => ({ p, c: commitmentOfKey(a.commitments, p.key) });
    const contributors: Contributor[] = list.map((p) => { const c = commitmentOfKey(a.commitments, p.key); return { key: p.key, parts: p.parts, live: isActive(p), gift: c ? { donor: c.supporterName, once: c.once === true, paid: c.paid, planned: c.planned, planStatus: c.planStatus || "active", look: needsLook(c) } : undefined }; });
    // Rule: an ended contribution holds nothing, so its months show nothing expected. Each live gift fills its own units of the whole, one after another, and what no gift has filled yet is empty.
    const fillers = liveOnes.map(withCommitment);
    const cells = a.months.map((month) => {
      const slots: Slot[] = [];
      for (const { p, c } of fillers) for (let i = 0; i < p.parts && slots.length < whole; i++) slots.push(c ? { status: slotOf(monthStatus(c, month, a.today)), commitmentKey: c.subscriptionId } : { status: "g", commitmentKey: "" });
      while (slots.length < whole) slots.push({ status: "g", commitmentKey: "" });
      return { month, slots };
    });
    // Rule (decision 199): a gift paid in a fixed number of instalments funds the outcome as the instalments arrive, so its share is the part paid out of planned. A single payment, or a plan that runs until cancelled, counts as fully funded.
    const share = (c: Commitment | undefined): number => (c && c.once !== true && c.planned !== null && c.planned > 0 ? Math.min(1, c.paid / c.planned) : 1);
    const fundedUnits = counted.map(withCommitment).reduce((n, { p, c }) => n + p.parts * share(c), 0);
    const funded = Math.min(100, Math.round((100 * fundedUnits) / whole));
    const unitsHeld = cells.reduce((n, m) => n + m.slots.filter((x) => x.status === "p" || x.status === "e").length, 0);
    const lastEnded = [...list].filter((p) => p.to !== undefined).sort((x, y) => (y.to ?? "").localeCompare(x.to ?? ""))[0];
    rows.push({
      ref, stockId: first.stockId ?? "", key: first.key, itemId: first.itemId, giftProjectId: first.giftProjectId, partnerId: a.partnerOf(first.key),
      gift: contributors[0]?.gift, contributors,
      parts: counted.reduce((n, p) => n + p.parts, 0), whole, funded, live, since: first.at.slice(0, 10), endedOn: live ? "" : lastEnded?.to ?? "", why: live ? "" : lastEnded?.endReason ? END_LABEL[lastEnded.endReason as EndReason] : "Ended",
      pct: cells.length === 0 ? 0 : Math.round((100 * unitsHeld) / (whole * cells.length)),
      missed: cells.filter((m) => m.slots.some((x) => x.status === "m")).length, cells,
    });
  }
  return rows.sort((x, y) => x.ref.localeCompare(y.ref));
}

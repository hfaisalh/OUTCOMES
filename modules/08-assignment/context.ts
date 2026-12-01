/**
 * context.ts
 *
 * What it does: builds what an assignment run needs to know, from what a caller holds: each workflow's Assignment and Reassign settings, the room a partner's own enrolled children give, and the gifts left out because they are stalled or waiting.
 * Who calls it: every screen and server action that assigns, through assignment.ts. Depends on: the workflow, partner, enrolment and plan rules. Pure: no database, no screen, so it can be ported (CLAUDE.md rule 4).
 * Data flow: the records, today and the settings in; an AssignContext out.
 */

import { payRulesOf, type SavedPayRules } from "../04b-commitments/pay-rules.js";
import { stalledGifts } from "../09-allocation/stalled.js";
import { DEFAULT_GRACE_DAYS } from "../05-outcomes/outcomes.js";
import { type WorkOrder } from "../01c-crm-connector/work-orders.js";
import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import { unitsOfItem } from "../02-project-rules/benefits.js";
import { assignOf, flagOf } from "../02-project-rules/workflows.js";
import { typeForFramework } from "../05-outcomes/outcome-types.js";
import type { Beneficiary } from "../07-beneficiaries/beneficiaries.js";
import type { Enrolment, ItemRules } from "../07-beneficiaries/enrolments.js";
import type { OutcomeType } from "../05-outcomes/outcome-types.js";
import { stockCount, type StockItem } from "../09-allocation/stock.js";
import { runnerOf } from "../06-projects/runner.js";
import { holdPlans } from "../04b-commitments/continuation.js";
import { projectOffers, type GiftProject, type Project } from "../06-projects/projects.js";
import type { AssignContext } from "./assignment.js";

// Builds the context from what the callers hold: each workflow gives its Assignment setting (automatic or suggest) and its Reassign switch.
export function contextFrom(a: { graceDays?: number; payRules?: SavedPayRules | undefined; workOrders: WorkOrder[]; partners: Project[]; giftProjects: GiftProject[]; frameworks: FrameworkTemplate[]; outcomeTypes: OutcomeType[]; urgent?: Set<string>; refused?: Record<string, string[]>; today: string; now: string; enrolments?: Enrolment[]; beneficiaries?: Beneficiary[]; rulesOf?: (itemId: string) => ItemRules | undefined; itemUnits?: Record<string, number>; stock?: StockItem[] }): AssignContext {
  const fw = (id: string): FrameworkTemplate | undefined => a.frameworks.find((f) => f.id === id);
  // Rule (DECISIONS 183): the units a partner's own children give for a benefit. One whole child is the units of its workflow (3 for an orphan, 1 for a scholarship).
  const itemFramework: Record<string, string> = {};
  for (const w of a.workOrders) if ((w.frameworkId ?? "") !== "" && itemFramework[w.itemId] === undefined) itemFramework[w.itemId] = w.frameworkId as string;
  const derived: AssignContext["derived"] = a.rulesOf && a.enrolments && a.beneficiaries ? (p, itemId, giftProjectId) => {
    const rules = a.rulesOf?.(itemId);
    // Rule (DECISIONS 209): for a benefit where the gift comes first, or with no beneficiary, a partner that has parked outcomes has that many whole outcomes of capacity. With none parked, its typed capacity applies as before.
    if (rules && (rules.first === "gift" || rules.receiver === "none")) {
      const n = stockCount(a.stock ?? [], p.id, itemId, giftProjectId);
      return n > 0 ? n * unitsOfItem(a.itemUnits, itemId, fw(itemFramework[itemId] ?? "")?.unitsPerBeneficiary ?? 1) : undefined;
    }
    if (!rules || rules.first !== "beneficiary" || rules.receiver === "none") return undefined;
    const whole = unitsOfItem(a.itemUnits, itemId, fw(itemFramework[itemId] ?? "")?.unitsPerBeneficiary ?? 1); // the item's own number, else its workflow's (DECISIONS 188)
    const byId = new Map((a.beneficiaries ?? []).map((b) => [b.id, b]));
    const inScope = (gpId: string): boolean => {
      if (giftProjectId !== "") return gpId === giftProjectId; // a gift for a project: that project's children
      const gp = a.giftProjects.find((g) => g.id === gpId);
      return !!gp && gp.partnerIds.includes(p.id) && projectOffers(gp, itemId); // any project the partner delivers for
    };
    return (a.enrolments ?? []).filter((e) => {
      const b = byId.get(e.beneficiaryId);
      return e.status === "active" && e.role === "" && e.itemId === itemId && inScope(e.giftProjectId) && !!b && b.status === "active" && runnerOf(a.giftProjects.find((g) => g.id === e.giftProjectId), e.clusterId, b.partnerId) === p.id && (b.kind !== "person" || b.eligibility === "ready");
    }).length * whole;
  } : undefined;
  return {
    payRules: a.payRules, ...(payRulesOf(a.payRules).stallGifts ? { stalled: stalledGifts(a.workOrders, a.today, a.graceDays ?? DEFAULT_GRACE_DAYS) } : {}), workOrders: holdPlans(a.workOrders, a.today, a.payRules), partners: a.partners, giftProjects: a.giftProjects, urgent: a.urgent ?? new Set(), ...(a.refused ? { refused: a.refused } : {}), today: a.today, now: a.now, ...(derived ? { derived } : {}),
    modeOf: (id) => { const f = fw(id); return f ? assignOf(f, typeForFramework(a.outcomeTypes, id)) : "suggest"; },
    reassignOf: (id) => { const f = fw(id); return f ? flagOf(f, "reassign") : true; },
    urgentOf: (id) => { const f = fw(id); return f ? flagOf(f, "urgent") : true; },
  };
}

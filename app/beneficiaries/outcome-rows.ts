/**
 * outcome-rows.ts
 *
 * What it does: works out the outcomes of an organisation (OUT-0001 and so on) from its allocations and gifts, with the names a screen needs beside them
 * (benefit, type, project, partner). One place, so the Outcomes list and an outcome's own window always agree (DECISIONS 498).
 * Who calls it: app/beneficiaries/outcome-records-page.ts and app/beneficiaries/outcome-window.ts. Depends on: modules/10-outcome-records (the rule), 07-beneficiaries, 05-outcomes, 02-project-rules. Pure: a View in, rows and look-ups out.
 */

import { commitmentsFor } from "../../modules/07-beneficiaries/implementation";
import { itemRulesOf } from "../../modules/07-beneficiaries/enrolments";
import { monthsAround, perPeriodRule } from "../../modules/05-outcomes/outcomes";
import { unitsOfItem } from "../../modules/02-project-rules/benefits";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { outcomeRows } from "../../modules/10-outcome-records/outcome-records";
import type { View } from "../shared/pages";

// What comes back: every outcome, the months shown, and the names a screen puts beside them.
export function outcomeData(v: View) {
  const today = v.today ?? "2026-01-01";
  const fws = v.frameworks ?? [];
  const projects = v.giftProjects ?? [];
  const stockName = (id: string): string => (v.allocations?.stock ?? []).find((s) => s.id === id)?.name ?? "";
  const months = monthsAround(today, 5, 6);
  const itemName = new Map((v.workOrders ?? []).map((w) => [w.itemId, w.itemName]));
  const itemFw = new Map<string, string>();
  for (const w of v.workOrders ?? []) if (w.frameworkId && !itemFw.has(w.itemId)) itemFw.set(w.itemId, w.frameworkId);
  const whole = (itemId: string): number => unitsOfItem(v.itemUnits, itemId, fws.find((x) => x.id === itemFw.get(itemId))?.unitsPerBeneficiary ?? 1);
  const partnerOfKey = new Map((v.assignments?.records ?? []).map((x) => [x.key, x.partnerId]));
  const partnerName = (id: string): string => (v.projects ?? []).find((p) => p.id === id)?.name ?? id;
  const typeOf = (itemId: string): string => itemRulesOf(v.itemKinds ?? {}, (v.kindFeatures ?? {}) as SavedFeatures, itemId, itemName.get(itemId) ?? "")?.kindLabel ?? "No type yet";
  const projectName = (id: string): string => projects.find((p) => p.id === id)?.name ?? "";
  const all = outcomeRows({ allocations: v.allocations?.records ?? [], commitments: commitmentsFor(v.workOrders ?? [], perPeriodRule(fws), today), partnerOf: (k) => partnerOfKey.get(k) ?? "", whole, months, today });
  return { all, months, projects, itemName, typeOf, partnerName, projectName, stockName, today };
}

/**
 * report-input.ts
 *
 * What it does: gathers what a project report is built from (DECISIONS 532): the project, its work orders with whether each is delivered and complete, its distributions, its diary and its approved Source orders.
 * Who calls it: app/windows/project-window.ts (to draw the Reports tab) and app/windows/project-report-events.ts (to copy the report). Depends on: the page state, the Progress page's standings (the one place a gift's stage is read), and the rules that match a work order to its project.
 * Data flow: a project id -> a ReportInput. Reads the page state only; changes nothing.
 *
 * Rules:
 * - Rule: delivered and complete are read the way the Progress page reads them, so a report never disagrees with it.
 * - Rule: a recurring gift is one plan: its payments share the plan's standing.
 */

import { projectOfOrder } from "../../modules/08-assignment/assignment";
import { deliveryFlags } from "../../modules/12-progress/progress";
import { emptyDiary } from "../../modules/38-diary/diary";
import { originLabel, originsOf } from "../../modules/39-source-orders/origin";
import { orderValue } from "../../modules/39-source-orders/orders";
import { sourceName } from "../../modules/39-source-orders/sources";
import { evidenceOf } from "../../modules/42-evidence/evidence";
import { emptyDistributions } from "../../modules/40-distributions/distributions";
import type { ReportInput } from "../../modules/41-project-reports/report";
import { standingsOf } from "../allocation/progress-page";
import { view } from "../session/view";
import { state } from "../state";

export function reportInputOf(projectId: string): ReportInput {
  const v = view(), g = state.giftProjects.find((x) => x.id === projectId);
  const mine = state.workOrders.filter((w) => projectOfOrder(w, state.giftProjects)?.id === projectId);
  const byKey = new Map(standingsOf(v).map((s) => [s.key, s]));
  const flags = (w: (typeof mine)[number]) => { const s = byKey.get(w.key) ?? (w.subscriptionId ? byKey.get(`sub:${w.subscriptionId}`) : undefined); return { delivered: !!s && deliveryFlags(s).delivered, complete: s?.complete === true }; };
  const so = state.sourceOrders;
  return {
    orgName: state.me?.orgName ?? "", today: v.today ?? new Date().toISOString().slice(0, 10), paidBy: originLabel(originsOf(mine)),
    project: { name: g?.name ?? projectId, ...(g?.place ? { place: g.place } : {}), ...(g?.lead ? { lead: g.lead } : {}), ...(g?.start ? { start: g.start } : {}), ...(g?.plannedEnd ? { plannedEnd: g.plannedEnd } : {}), ...(g?.actualEnd ? { actualEnd: g.actualEnd } : {}) },
    work: mine.map((w) => ({ key: w.key, itemName: w.itemName, quantity: w.quantity, paidDate: w.paidDate, excluded: w.status === "excluded", ...flags(w), lineTotal: w.lineTotal ?? w.amount * w.quantity, currency: w.currency ?? "" })),
    events: (state.distributions ?? emptyDistributions()).events.filter((e) => e.projectId === projectId),
    entries: (state.diary ?? emptyDiary()).entries.filter((e) => e.projectId === projectId),
    evidence: evidenceOf(state.evidence, projectId),
    orders: so ? so.orders.filter((o) => o.projectId === projectId && o.status === "approved").map((o) => ({ id: o.id, name: o.name, sourceName: sourceName(so, o.sourceId), day: (o.approvedAt ?? o.date).slice(0, 10), value: orderValue(o), currency: o.currency })) : [],
  };
}

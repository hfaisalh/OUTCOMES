/**
 * timeline-state.ts
 *
 * What it does: gathers what the timeline is built from out of the screen's View (DECISIONS 353): the records, the outbox, the names of partners, projects and benefits, the words of each phase, and the change summaries the server gave for this thing.
 * Who calls it: the card (timeline-card.ts) and the loader (timeline-load.ts). Depends on: the View and the timeline types. Pure: the View in, the timeline's state out.
 * Data flow: one View and, in live mode, the summaries asked for earlier; nothing is read from a server here.
 */

import type { ChangeSummary, TimelineState } from "../../modules/24-timeline/types";
import type { View } from "../shared/pages";

export function timelineState(v: View, changes?: ChangeSummary[]): TimelineState {
  const itemNames: Record<string, string> = {};
  for (const w of v.workOrders) itemNames[w.itemId] = w.itemName;
  const stepLabels: Record<string, string> = {};
  for (const f of v.frameworks ?? []) for (const s of f.stages ?? []) stepLabels[s.id] = s.label;
  return {
    workOrders: v.workOrders, assignments: v.assignments?.records ?? [], confirmations: v.confirmations?.records ?? [], progress: v.progress?.records ?? [], allocations: v.allocations?.records ?? [],
    enrolments: v.enrolments?.records ?? [], beneficiaries: v.beneficiaries?.records ?? [], partners: (v.projects ?? []).map((p) => ({ id: p.id, name: p.name })), outbox: v.outbox?.records ?? [],
    projectNames: Object.fromEntries((v.giftProjects ?? []).map((g) => [g.id, g.name])), itemNames, stepLabels, ...(changes ? { changes } : {}),
  };
}

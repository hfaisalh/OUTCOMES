/**
 * loads.ts
 *
 * What it does: the room each partner has left for each benefit it delivers, for the partner table of the Assignment page.
 * Who calls it: app/allocation/assignment-page.ts and the tests. Depends on: assignment.ts and the partner types. Pure: no database, no screen (CLAUDE.md rule 4).
 * Data flow: the partners and the assignments in; one line for each partner and benefit out.
 */

import { capacityFor, type Project } from "../06-projects/projects.js";
import { liveRecords, taken, type AssignContext, type Assignments } from "./assignment.js";

// The room each partner has left for each item it delivers, for the partner table. `capacity` is the typed ceiling (undefined when none). `derived` is the units its own enrolled children give (DECISIONS 183), undefined for a
// benefit where the beneficiary does not come first.
export interface Load { partnerId: string; itemId: string; capacity: number | undefined; derived?: number; taken: number }
export function loads(partners: Project[], existing: Assignments, ctx?: AssignContext): Load[] {
  const out: Load[] = [];
  const records = ctx ? liveRecords(ctx, existing.records) : existing.records; // a parked plan does not use up room (DECISIONS 185)
  for (const p of partners) {
    const items = new Set([...(p.itemIds ?? []), ...records.filter((a) => a.partnerId === p.id).map((a) => a.itemId)]);
    for (const itemId of items) {
      const d = ctx?.derived?.(p, itemId, "");
      out.push({ partnerId: p.id, itemId, capacity: capacityFor(p, itemId), ...(d !== undefined ? { derived: d } : {}), taken: taken(records, p.id, itemId) });
    }
  }
  return out;
}

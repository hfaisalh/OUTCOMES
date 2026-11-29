/**
 * timeline-ui.ts
 *
 * What it does: what the history screens keep while a person looks (DECISIONS 353): which stage is being filtered on, the change summaries the server gave for each thing asked about, which ones were already asked for, and which outcome's history window is open.
 * Who calls it: app/state.ts, the card, the loader, the events and the window. Depends on: the change summary type (modules/24-timeline/types.ts). Pure: types and one builder.
 * Data flow: static state. A change of any record clears what was asked (timeline-load.ts), so the history is read again after every change.
 */

import type { ScopeKind } from "../../modules/24-timeline/scopes";
import type { ChangeSummary } from "../../modules/24-timeline/types";

export interface TimelineUi {
  stage: string; // "" for every stage, or the stage being shown
  changes: Record<string, ChangeSummary[]>; // by "kind:id"
  asked: Record<string, true>; // "kind:id" already asked for, so it is asked once
  window: { id: string }; // the outcome whose history window is open, "" when none
}
export const newTimelineUi = (): TimelineUi => ({ stage: "", changes: {}, asked: {}, window: { id: "" } });

// The key of one thing asked about, such as "gift:sub:601" or "outcome:PMP-0007".
export const scopeId = (kind: ScopeKind, id: string): string => `${kind}:${id}`;

/**
 * priority.ts
 *
 * What it does: turns Priority on or off for one gift or several, with Undo (DECISIONS 285, 404).
 * Who calls it: change-events.ts (the switch in the gift window) and page-clicks.ts (the bar for ticked gifts). Depends on: undoable.ts.
 * Rule: Undo reverses only the gifts whose Priority this change altered.
 */

import { state } from "../state";
import { changeWithUndo } from "./undoable";

export function setPriority(keys: string[], on: boolean): Promise<void> {
  const had = new Set(state.priorityGifts);
  const altered = keys.filter((k) => had.has(k) !== on);
  return changeWithUndo({ body: { action: "gift-priority", keys, on }, inverse: altered.length ? { action: "gift-priority", keys: altered, on: !on } : null });
}

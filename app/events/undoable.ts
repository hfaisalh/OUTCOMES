/**
 * undoable.ts
 *
 * What it does: makes one change and, when it worked, offers Undo on the "done" message (DECISIONS 404).
 * Who calls it: the event files for answers, priority, assigning and allocating. Depends on: the outcome change, the toast and the draw.
 * Data flow: the change and its exact opposite in; the change is made, and the opposite runs only if the person presses Undo.
 *
 * Rules:
 * - Rule: Undo is offered only when the change worked, and only where an exact opposite exists.
 * - Rule: the opposite names the same records that changed, never "whatever matches now".
 */

import { draw } from "../draw/draw";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { offerUndo } from "../shared/toast";
import { state } from "../state";

export interface Change {
  body: Record<string, unknown>;
  inverse: Record<string, unknown> | null; // null: nothing to undo
  said?: string; // shown when the change gives no message of its own
  after?: () => Promise<void>; // reads the saved data again, for example
}

export async function changeWithUndo({ body, inverse, said, after }: Change): Promise<void> {
  await outcomeChange(body);
  if (lastError()) return;
  const message = state.message || said || "Done.";
  if (after) await after();
  state.message = message;
  if (inverse) offerUndo(message, () => void changeWithUndo({ body: inverse, inverse: null, said: "Undone.", ...(after ? { after } : {}) }));
  draw();
}

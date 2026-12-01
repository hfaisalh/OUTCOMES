/**
 * mark-attention.ts
 *
 * What it does: marks a Needs attention entry reviewed, or reopens it, with Undo (DECISIONS 404).
 * Who calls it: page-clicks.ts. Depends on: the triage call, the toast, the state and the draw.
 * Data flow: the entry and the decision in; the saved marks changed and the list refreshed.
 */

import { draw } from "../draw/draw";
import { decideAttention } from "../shared/api";
import { offerUndo } from "../shared/toast";
import { state } from "../state";

export async function markAttention(id: string, action: "review" | "reopen", undoable = true): Promise<void> {
  try {
    state.attention = (await decideAttention(id, action)).items;
    state.message = action === "review" ? "Marked reviewed." : "Reopened.";
    if (undoable) offerUndo(state.message, () => void markAttention(id, action === "review" ? "reopen" : "review", false));
  } catch (e) {
    state.message = e instanceof Error ? e.message : "That did not work.";
  }
  draw();
}

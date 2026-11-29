/**
 * communications-reply.ts
 *
 * What it does: puts the answer to one outbox request into the screen state (DECISIONS 352): the new outbox, the note to show, what could not be made, the IDs a results file did not match, and the file to save for a download.
 * Who calls it: app/outcomes/live-reply.ts (signed in) and app/communications/communications-demo.ts (the demo). Depends on: app/state.ts, communications-ui.ts and communications-download.ts.
 * Data flow: the new Outbox, the note and the file in; the state's outbox and page memory changed, the file saved.
 *
 * Rules:
 * - Rule: after a request the choice and the open message are cleaned up (a message that is gone is dropped), and a download or a mark clears the choice, so the same ones are not acted on twice by accident.
 * - Rule: a note is shown once. The next request clears it.
 */

import type { Exported } from "../../modules/23-outbox/file";
import type { Note } from "../../modules/23-outbox/request";
import type { Outbox } from "../../modules/23-outbox/types";
import { state } from "../state";
import { saveFile } from "./communications-download";
import { tidyUi } from "./communications-ui";

export function applyOutboxReply(outbox: Outbox, note?: Note, file?: Exported): void {
  const ui = state.obxUi;
  state.outbox = outbox;
  ui.note = note?.message ?? ""; ui.error = "";
  ui.skipped = note?.skipped ?? []; ui.unknown = note?.unknown ?? []; ui.problems = note?.problems ?? [];
  if (file || (note && /marked|updated/.test(note.message))) ui.picked = [];
  tidyUi(ui, outbox.records);
  if (file) saveFile(file);
}

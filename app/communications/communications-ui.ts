/**
 * communications-ui.ts
 *
 * What it does: what the Communications page keeps on screen while a person works (DECISIONS 352): which messages are chosen, which one is open, the status being looked at, the download options, and the last note or refusal. It is only the screen's memory: the messages themselves are the outbox the server keeps.
 * Who calls it: the page (communications-page.ts), its parts, its events and its reply handling. Depends on: the outbox types. Pure: no screen, no server.
 * Data flow: a click changes this state and the page is drawn again; a download, a mark or an upload asks the shell to change the outbox (server or demo) and the answer's note comes back here.
 *
 * Rules:
 * - Rule: the messages a person chose are kept by their ID, so choosing survives a redraw and a message that is gone is dropped from the choice.
 * - Rule: the download defaults to "Fields only" in a CSV, which is the safe choice for a mailing tool that owns its own design.
 */

import type { Format, Mode } from "../../modules/23-outbox/file";
import type { Instruction, Status } from "../../modules/23-outbox/types";
import type { EmailSettings } from "../../modules/27-email/types";
import type { Senders } from "../../modules/26-senders/types";

export interface ObxUi {
  filter: "all" | Status | "approval"; // the status being looked at; "approval" is the messages that wait for a person's approval (DECISIONS 514)
  open: string; // the ID of the message open below the list, "" for none
  picked: string[]; // the IDs chosen for a download or a mark
  format: Format; mode: Mode;
  width: "desktop" | "mobile"; // the width of the preview
  confirm: string; // the action waiting for a second press, such as revoke:<id>, so a link is never switched off by one stray click
  note: string; error: string;
  skipped: { kind: string; giftKey: string; why: string }[]; // what could not be made, and why
  unknown: string[]; // IDs in a results file that are not in the outbox
  problems: string[]; // what a download could not finish, such as a message whose template is gone
  emailDraft?: EmailSettings; // the mail settings as typed when the provider was switched, so nothing typed is lost before Save
  senders?: Senders; // the list of senders and rules being edited on the page, not saved until Save is pressed (DECISIONS 356). Absent: the saved list is shown
}

export const newObxUi = (): ObxUi => ({ filter: "all", open: "", picked: [], format: "csv", mode: "fields", width: "desktop", confirm: "", note: "", error: "", skipped: [], unknown: [], problems: [] });

// Keep the open message and the choice only while they are still in the outbox.
export function tidyUi(ui: ObxUi, records: Instruction[]): void {
  const have = new Set(records.map((i) => i.id));
  if (!have.has(ui.open)) ui.open = "";
  ui.picked = ui.picked.filter((id) => have.has(id));
}

/**
 * backups.ts
 *
 * What it does: the state of the Backups card and its one action, Back up now (DECISIONS 470). The list is asked for the first time the card is drawn.
 * Who calls it: app/setup/organisation-page.ts and app/events/backups-events.ts. Depends on: the server calls and the redraw.
 */

import { backupList, backupNow } from "../shared/api";
import { draw } from "../draw/draw";
import type { BackupsUi } from "../setup/backups-card";
import { state } from "../state";

const ui: BackupsUi & { org: string; asked: boolean } = { loaded: false, list: [], keep: { auto: 7, manual: 5 }, busy: false, note: "", error: "", org: "", asked: false };

/** The card as it should be drawn now. Asks the server once for each organisation opened. */
export function backupsUi(): BackupsUi {
  const org = state.me?.org ?? "";
  if (ui.org !== org) Object.assign(ui, { org, asked: false, loaded: false, list: [], note: "", error: "" });
  if (!ui.asked && state.live()) {
    ui.asked = true;
    void backupList().then((r) => { ui.list = r.backups; ui.keep = r.keep; }, (e: unknown) => { ui.error = e instanceof Error ? e.message : "The backups could not be read."; }).then(() => { ui.loaded = true; draw(); });
  }
  return ui;
}

export async function backUpNow(): Promise<void> {
  ui.busy = true; ui.note = ""; ui.error = "";
  draw();
  try { const r = await backupNow(); ui.list = r.backups; ui.keep = r.keep; ui.note = "Backed up. It is at the top of the list."; } catch (e) { ui.error = e instanceof Error ? e.message : "The backup did not finish. Try again."; }
  ui.busy = false;
  draw();
}

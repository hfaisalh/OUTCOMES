/**
 * backups-card.ts
 *
 * What it does: the Backups card on the Organisation page (DECISIONS 470): when the organisation was last backed up, the backups kept, and a Back up now button.
 * Who calls it: app/setup/organisation-page.ts. Depends on: the shared page helpers. Pure: it returns HTML text.
 * Data flow: the list of backups and the screen's state -> a short list and one button.
 *
 * UX: the list shows when, why, by whom and how big, never the contents. Putting a backup back is not offered here, since it replaces what is there now.
 */

import { esc } from "../shared/pages";

// --- State the card is drawn from ---

export interface BackupRow { id: string; at: string; kind: "auto" | "manual"; by: string; bytes: number; gifts: number }
export interface BackupsUi { loaded: boolean; list: BackupRow[]; keep: { auto: number; manual: number }; busy: boolean; note: string; error: string }

// --- Words ---

const size = (bytes: number): string => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const when = (iso: string): string => new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

// --- The card ---

export function backupsCard(ui: BackupsUi): string {
  const rows = ui.list.map((b) => `<tr><td>${esc(when(b.at))}</td><td>${b.kind === "auto" ? "Nightly" : "By hand"}</td><td>${esc(b.by)}</td><td class="num">${b.gifts.toLocaleString("en-GB")}</td><td class="num">${size(b.bytes)}</td></tr>`).join("");
  const last = ui.list[0];
  return `<div class="card backups-card"><h2>Backups</h2>
    <p class="muted">A copy of everything this organisation holds: its setup, gifts, records and history. One is made every night, and you can make one before a large change. The last ${ui.keep.auto} nightly backups and the last ${ui.keep.manual} made by hand are kept.</p>
    ${!ui.loaded ? '<p class="muted">Loading.</p>' : last ? `<p>Last backup: <b>${esc(when(last.at))}</b> (${last.kind === "auto" ? "nightly" : `by ${esc(last.by)}`}).</p>` : '<p class="muted">No backup has been made yet. The first nightly one is made tonight.</p>'}
    ${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    ${ui.note ? `<div class="note" role="status">${esc(ui.note)}</div>` : ""}
    <div class="actions"><button type="button" class="primary" data-backup="now"${ui.busy ? " disabled" : ""}>${ui.busy ? "Backing up" : "Back up now"}</button></div>
    ${rows ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>Kind</th><th>By</th><th class="num">Gifts</th><th class="num">Size</th></tr></thead><tbody>${rows}</tbody></table></div>` : ""}
    <p class="muted">To put a backup back, ask your AMAL Platform platform administrator. It replaces what is there now, so it is never done from this screen.</p>
  </div>`;
}

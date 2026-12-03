/**
 * backups-events.ts
 *
 * What it does: listens to the Backups card's one button (DECISIONS 470).
 * Who calls it: app/main.ts, once. Depends on: app/session/backups.ts.
 */

import { backUpNow } from "../session/backups";

export function installBackupsEvents(): void {
  document.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest?.('[data-backup="now"]')) void backUpNow();
  });
}

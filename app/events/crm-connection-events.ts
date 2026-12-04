/**
 * crm-connection-events.ts
 *
 * What it does: listens to the CRM connection card (DECISIONS 467, 468): typing the address, Save, Test, Read everything again, Read the catalogue and Remove the report-back key (DECISIONS 476, 481, 482).
 * Who calls it: app/main.ts, once. Depends on: app/session/crm-connection.ts.
 * Rule: the two keys are read from their boxes only when Save is pressed, and are handed straight on.
 */

import { readEverythingAgain, readTheCatalogue, removeReportKey, saveConnection, shareConnection, stopShared, testTheConnection, typeAddress, useSharedConnection } from "../session/crm-connection";
import { askSure } from "../shared/ask";

const boxValue = (id: string): string => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? "";

export function installCrmConnectionEvents(): void {
  document.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === "crm-base") typeAddress(t.value);
  });
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-crm]") as HTMLElement | null;
    if (!b) return;
    if (b.dataset.crm === "save") void saveConnection(boxValue("crm-token"), boxValue("crm-report"));
    else if (b.dataset.crm === "test") void testTheConnection();
    else if (b.dataset.crm === "reread") void readEverythingAgain();
    else if (b.dataset.crm === "catalogue") void readTheCatalogue();
    else if (b.dataset.crm === "use-shared") void askSure("Set this organisation to read the shared CRM connection? It replaces any connection of its own, and the next pick-up reads everything from the start. It takes only the sites on its list.", "Use the shared connection", false).then((yes) => { if (yes) void useSharedConnection(); });
    else if (b.dataset.crm === "share") void askSure("Make this the shared connection for internal organisations? Each one still has to be set to use it, and takes only its own sites.", "Share this connection", false).then((yes) => { if (yes) void shareConnection(); });
    else if (b.dataset.crm === "stop-shared") void askSure("Stop reading the shared connection? This organisation goes back to uploaded files. Its gifts stay.", "Stop using it").then((yes) => { if (yes) void stopShared(); });
    else if (b.dataset.crm === "drop-report") void askSure("Take the report-back key away? Reading the CRM carries on. Nothing is sent back to the CRM until a new key is saved.", "Take the key away").then((yes) => { if (yes) void removeReportKey(); });
  });
}

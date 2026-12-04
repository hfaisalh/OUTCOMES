/**
 * crm-connection-events.ts
 *
 * What it does: listens to the CRM connection card (DECISIONS 467, 468): typing the address, Save and Test.
 * Who calls it: app/main.ts, once. Depends on: app/session/crm-connection.ts.
 * Rule: the two keys are read from their boxes only when Save is pressed, and are handed straight on.
 */

import { readEverythingAgain, readTheCatalogue, saveConnection, testTheConnection, typeAddress } from "../session/crm-connection";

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
  });
}

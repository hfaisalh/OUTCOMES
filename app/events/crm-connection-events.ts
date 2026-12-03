/**
 * crm-connection-events.ts
 *
 * What it does: listens to the CRM connection card (DECISIONS 467): typing in its three boxes, Save and Test.
 * Who calls it: app/main.ts, once. Depends on: app/session/crm-connection.ts.
 */

import { saveConnection, testTheConnection, typeConnection } from "../session/crm-connection";

const FIELD: Record<string, "baseUrl" | "tokenEnv" | "reportTokenEnv"> = { "crm-base": "baseUrl", "crm-token": "tokenEnv", "crm-report": "reportTokenEnv" };

export function installCrmConnectionEvents(): void {
  document.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    const field = FIELD[t.id ?? ""];
    if (field) typeConnection(field, t.value);
  });
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-crm]") as HTMLElement | null;
    if (!b) return;
    if (b.dataset.crm === "save") void saveConnection();
    else if (b.dataset.crm === "test") void testTheConnection();
  });
}

/**
 * crm-connection.ts
 *
 * What it does: the state of the CRM connection card and its two actions: save the connection, and try it (DECISIONS 467).
 * Who calls it: app/events/crm-connection-events.ts and app/draw/page-body.ts. Depends on: the server calls, the app's state and the redraw.
 * Data flow: what was typed -> the server -> the saved connection or the list of checks, back onto the card. No key is ever held here.
 */

import { crmConnect, crmTest } from "../shared/api";
import { draw } from "../draw/draw";
import type { CrmConnectionUi } from "../setup/crm-connection-card";
import { state } from "../state";

// --- State ---

const ui = { typed: null as { baseUrl: string; tokenEnv: string; reportTokenEnv: string } | null, busy: "", note: "", error: "", test: null as CrmConnectionUi["test"] };

/** The card as it should be drawn now: what was typed, else what is saved. */
export function crmConnectionUi(): CrmConnectionUi {
  const saved = state.crmConnection;
  const shown = ui.typed ?? saved ?? { baseUrl: "", tokenEnv: "", reportTokenEnv: "" };
  return { ...shown, saved: !!saved || state.crmDirect, canSet: state.me?.platform === true, busy: ui.busy, note: ui.note, error: ui.error, test: ui.test };
}

/** Keeps what is being typed, so a redraw never loses it. */
export function typeConnection(field: "baseUrl" | "tokenEnv" | "reportTokenEnv", value: string): void {
  ui.typed = { ...(ui.typed ?? state.crmConnection ?? { baseUrl: "", tokenEnv: "", reportTokenEnv: "" }), [field]: value };
}

// --- Actions ---

async function run(text: string, work: () => Promise<void>): Promise<void> {
  ui.busy = text; ui.error = ""; ui.note = "";
  draw();
  try { await work(); } catch (e) { ui.error = e instanceof Error ? e.message : "That did not work. Try again."; }
  ui.busy = "";
  draw();
}

export const saveConnection = (): Promise<void> => run("Saving the connection", async () => {
  const r = await crmConnect(ui.typed ?? state.crmConnection ?? { baseUrl: "", tokenEnv: "", reportTokenEnv: "" });
  state.crmConnection = r.connection ?? undefined;
  state.crmDirect = !!r.connection;
  ui.typed = null;
  ui.test = null;
  ui.note = r.connection ? "Saved. Now test the connection." : "The connection was taken away. This organisation uses uploaded files again.";
});

export const testTheConnection = (): Promise<void> => run("Asking the CRM. This reads five rows and saves nothing.", async () => { ui.test = await crmTest(); });

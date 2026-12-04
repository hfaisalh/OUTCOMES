/**
 * crm-connection.ts
 *
 * What it does: the state of the CRM connection card and its actions: save the connection, try it, read everything again, and read the catalogue (DECISIONS 467, 468, 476, 481).
 * Who calls it: app/events/crm-connection-events.ts and app/draw/page-body.ts. Depends on: the server calls, the app's state and the redraw.
 * Data flow: the address and keys typed -> sent once to the server, which locks the keys -> the card is told only that they are saved.
 *
 * Rule: a typed key is never kept in this file. It is read from its box at the moment of saving, sent, and the box is emptied by the redraw.
 */

import { crmCatalogue, crmConnect, crmShare, crmUseShared, crmReread, crmTest } from "../shared/api";
import { draw } from "../draw/draw";
import type { CrmConnectionUi } from "../setup/crm-connection-card";
import { state } from "../state";

// --- State ---

const ui = { typedUrl: null as string | null, busy: "", note: "", error: "", test: null as CrmConnectionUi["test"] };

/** The card as it should be drawn now: the address typed, else the one saved. */
export function crmConnectionUi(): CrmConnectionUi {
  const saved = state.crmConnection;
  return { baseUrl: ui.typedUrl ?? saved?.baseUrl ?? "", hasRead: saved?.hasRead ?? state.crmDirect, hasReport: saved?.hasReport ?? false, saved: !!saved || state.crmDirect, shared: saved?.shared === true, blocked: saved?.blocked ?? "", mayUseShared: state.crmShare?.internal === true && state.crmShare.exists, mayShare: state.crmShare?.internal === true && saved !== undefined && !saved.shared, sharedExists: state.crmShare?.exists === true, canSet: state.me?.platform === true, busy: ui.busy, note: ui.note, error: ui.error, test: ui.test };
}

/** Keeps the address being typed, so a redraw never loses it. Keys are not kept. */
export const typeAddress = (value: string): void => { ui.typedUrl = value; };

// --- Actions ---

async function run(text: string, work: () => Promise<void>): Promise<void> {
  ui.busy = text; ui.error = ""; ui.note = "";
  draw();
  try { await work(); } catch (e) { ui.error = e instanceof Error ? e.message : "That did not work. Try again."; }
  ui.busy = "";
  draw();
}

/** `token` and `reportToken` come straight from their boxes; "" keeps the key already saved. */
export const saveConnection = (token: string, reportToken: string): Promise<void> => run("Saving the connection", async () => {
  const r = await crmConnect({ baseUrl: ui.typedUrl ?? state.crmConnection?.baseUrl ?? "", token, reportToken });
  state.crmConnection = r.connection ?? undefined;
  state.crmDirect = !!r.connection;
  ui.typedUrl = null;
  ui.test = null;
  ui.note = r.movedTo ? "Saved. This is a different CRM address, so the next pick-up reads everything from the start. Gifts already read from the earlier address stay: remove them first if they are test gifts. Now test the connection." : r.connection ? "Saved. The keys are locked and will not be shown again. Now test the connection." : "The connection and its keys were taken away. This organisation uses uploaded files again.";
});

export const readEverythingAgain = (): Promise<void> => run("Setting the next pick-up to read everything", async () => { await crmReread(); ui.note = "Done. Press Run pickup now, above: it will read the whole feed again. Nothing is removed, and gifts already here are not added twice."; });

export const testTheConnection = (): Promise<void> => run("Asking the CRM. This reads five rows and saves nothing.", async () => { ui.test = await crmTest(); });

/** Reads the CRM's items and keeps them as the catalogue (DECISIONS 481). A CRM that does not offer them yet changes nothing. */
export const readTheCatalogue = (): Promise<void> => run("Asking the CRM for its catalogue. No gift is read.", async () => {
  const r = await crmCatalogue();
  if (r.ok && r.catalogue) state.itemCatalogue = r.catalogue;
  ui.note = r.ok ? `Kept ${r.items ?? 0} catalogue items, ${r.feedback ?? 0} of them need feedback. No gifts were read. Next: match the items to workflows on the Workflows page.` : r.message ?? "The catalogue could not be read.";
});

/** Sets this organisation to read the shared connection (DECISIONS 502). */
export const useSharedConnection = (): Promise<void> => run("Setting this organisation to the shared connection", async () => {
  const r = await crmUseShared();
  state.crmConnection = r.connection ?? undefined;
  state.crmDirect = !!r.connection;
  ui.typedUrl = null; ui.test = null;
  ui.note = r.connection?.blocked ? `Set. One thing first: ${r.connection.blocked}` : "Set. This organisation now reads the shared connection, and takes only its own sites. Test the connection, then Run pickup.";
});

/** Makes this organisation's own connection the shared one, for every internal organisation set to use it (DECISIONS 502). */
export const shareConnection = (): Promise<void> => run("Sharing this connection", async () => {
  await crmShare();
  if (state.crmShare) state.crmShare = { ...state.crmShare, exists: true };
  ui.note = "Shared. Internal organisations can now be set to use this connection, with no key typed again. This organisation keeps its own copy.";
});

/** Goes back to uploaded files from the shared connection. The shared connection itself is untouched. */
export const stopShared = (): Promise<void> => run("Going back to uploaded files", async () => {
  const r = await crmConnect({ baseUrl: "", token: "", reportToken: "" });
  state.crmConnection = r.connection ?? undefined;
  state.crmDirect = !!r.connection;
  ui.note = "This organisation no longer reads the shared connection. Its gifts stay.";
});

/** Takes the saved report-back key away and keeps everything else (DECISIONS 482). */
export const removeReportKey = (): Promise<void> => run("Taking the report-back key away", async () => {
  const r = await crmConnect({ baseUrl: state.crmConnection?.baseUrl ?? "", token: "", reportToken: "", clearReport: true });
  state.crmConnection = r.connection ?? undefined;
  ui.note = "The report-back key was taken away. Reading the CRM carries on, and nothing is sent back until a new key is saved.";
});

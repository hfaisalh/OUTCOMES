/**
 * privileges-events.ts
 *
 * What it does: what happens on the Privileges tab of the platform console (DECISIONS 428): load what was changed, choose an account type, open a role, switch a privilege on or off, and put a role back to its usual set.
 * Who calls it: loaded by platform-events.ts, which also calls loadPrivileges when the tab opens. Depends on: the server calls (app/shared/api.ts), the screen state (privileges-ui.ts) and the shell's draw.
 * Data flow: a click or a switch asks the server, which answers with the saved changes; they are kept in `privilegesUi` and the page is drawn again. Nothing is kept in the browser.
 */

import { isAccountType } from "../../modules/30-privileges/catalogue";
import { platformPrivilegeChange, platformPrivileges } from "../shared/api";
import { shell } from "../shell";
import { privilegesUi as ui } from "./privileges-ui";

const fail = (e: unknown): void => { ui.error = e instanceof Error ? e.message : "That did not work."; ui.message = ""; shell.draw(); };
const SAVED = "Saved. It applies the next time a person with this role signs in.";

export async function loadPrivileges(): Promise<void> {
  try { ui.saved = (await platformPrivileges()).saved; ui.loaded = true; ui.error = ""; } catch (e) { return fail(e); }
  shell.draw();
}

// Sends one change, then draws again and puts the keyboard back where it was (the page is redrawn, so the control is a new element).
async function change(body: Record<string, unknown>, focusId: string): Promise<void> {
  try { ui.saved = (await platformPrivilegeChange({ type: ui.type, ...body })).saved; ui.message = SAVED; ui.error = ""; } catch (e) { fail(e); }
  shell.draw();
  document.getElementById(focusId)?.focus();
}

document.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement | null;
  const set = t?.dataset?.privSet;
  if (!t || set === undefined) return;
  const [role, privilege] = set.split("|");
  void change({ op: "set", role, privilege, on: t.checked }, t.id);
});

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-priv]") as HTMLElement | null;
  if (!b) return;
  const what = b.dataset.priv;
  if (what === "type" && isAccountType(b.dataset.type)) { ui.type = b.dataset.type; ui.open = ""; ui.message = ""; ui.error = ""; shell.draw(); }
  else if (what === "open") { const id = b.dataset.role ?? ""; ui.open = ui.open === id ? "" : id; shell.draw(); (document.querySelector(`[data-priv="open"][data-role="${CSS.escape(id)}"]`) as HTMLElement | null)?.focus(); }
  else if (what === "reset") void change({ op: "reset", role: b.dataset.role ?? "" }, "");
});

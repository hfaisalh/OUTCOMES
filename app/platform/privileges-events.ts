/**
 * privileges-events.ts
 *
 * What it does: what happens on the roles screen (DECISIONS 428, 430), in the platform console's Privileges tab and in the Roles tab of Users: load what was changed, choose an account type, open a role, switch a privilege on or off, put a role back to its usual set, add a role (empty, from a starting point or as a copy: DECISIONS 454), rename it and remove it.
 * Who calls it: loaded by platform-events.ts, which also calls loadPrivileges when the Privileges tab opens; app/users/users-events.ts calls openOrgRoles when the Roles tab opens. Depends on: the server calls (app/shared/api.ts), the screen state (privileges-ui.ts), the app state (for the organisation's own roles) and the shell's draw.
 * Data flow: a click or a switch asks the server, which answers with the saved layer; it is kept in `privilegesUi` (and, for an organisation, in what the Users page reads) and the page is drawn again. The screen says whose roles it shows in data-priv-scope, and the change goes to that place. Nothing is kept in the browser.
 */

import { removeThen } from "../shared/ask";
import { isAccountType } from "../../modules/30-privileges/catalogue";
import { roleSetsOf } from "../../modules/30-privileges/role-sets";
import { orgPrivilegeChange, platformPrivilegeChange, platformPrivileges } from "../shared/api";
import { shell } from "../shell";
import { state } from "../state";
import { privilegesUi as ui } from "./privileges-ui";

const fail = (e: unknown): void => { ui.error = e instanceof Error ? e.message : "That did not work."; ui.message = ""; shell.draw(); };
const SAVED = "Saved. It applies the next time a person with this role signs in.";
const value = (id: string): string => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";

// The platform console: the standard roles, read from the server.
export async function loadPrivileges(): Promise<void> {
  Object.assign(ui, { scope: "platform", below: {}, adding: false, open: "", message: "", error: "" });
  try { ui.saved = (await platformPrivileges()).saved; ui.loaded = true; } catch (e) { return fail(e); }
  shell.draw();
}
// The Roles tab of Users: this organisation's own roles over the platform's, as /api/me sent them.
export function openOrgRoles(): void {
  const p = state.me?.privileges;
  Object.assign(ui, { scope: "org", loaded: p !== undefined, saved: p?.org ?? {}, below: p?.platform ?? {}, adding: false, open: "", message: "", error: "" });
}

// Sends one change to the place the screen shows, then draws again and puts the keyboard back where it was (the page is redrawn, so the control is a new element).
async function change(body: Record<string, unknown>, done: string, focusId = ""): Promise<boolean> {
  try {
    const send = ui.scope === "org" ? orgPrivilegeChange : platformPrivilegeChange;
    ui.saved = (await send({ type: ui.type, ...body })).saved;
    if (ui.scope === "org" && state.me?.privileges) state.me.privileges.org = ui.saved; // the Users page reads the roles from here
    ui.message = done; ui.error = "";
  } catch (e) { fail(e); return false; }
  shell.draw();
  if (focusId) document.getElementById(focusId)?.focus();
  return true;
}

document.addEventListener("change", (e) => {
  // Choosing a starting point says what it gives, under the form.
  const from = e.target as HTMLSelectElement;
  if (from?.id === "pv-new-from") { const what = document.getElementById("pv-new-what"); if (what) what.textContent = from.selectedOptions[0]?.dataset["what"] ?? ""; return; }
  const t = e.target as HTMLInputElement | null;
  const set = t?.dataset?.privSet;
  if (!t || set === undefined) return;
  const [role, privilege] = set.split("|");
  void change({ op: "set", role, privilege, on: t.checked }, SAVED, t.id);
});

// Rule (DECISIONS 435): an icon sets the level to its own (view, edit or delete). Pressing the icon of the level already held steps one level down, so the eye of a view-only area switches the area off.
const STEP_DOWN: Record<string, string> = { view: "none", edit: "view", delete: "edit" };
document.addEventListener("click", (e) => {
  const lv = (e.target as HTMLElement).closest?.("[data-priv-level]") as HTMLElement | null;
  if (lv) {
    if (lv.getAttribute("aria-disabled") === "true") return;
    const [r, subject, step] = (lv.dataset.privLevel ?? "").split("|") as [string, string, string];
    return void change({ op: "level", role: r, subject, level: lv.dataset.now === step ? STEP_DOWN[step] : step }, SAVED, lv.id);
  }
  const b = (e.target as HTMLElement).closest?.("[data-priv]") as HTMLElement | null;
  if (!b) return;
  const what = b.dataset.priv, role = b.dataset.role ?? "";
  if (what === "type" && isAccountType(b.dataset.type)) { Object.assign(ui, { type: b.dataset.type, open: "", adding: false, message: "", error: "" }); shell.draw(); }
  else if (what === "open") { ui.open = ui.open === role ? "" : role; shell.draw(); (document.querySelector(`[data-priv="open"][data-role="${CSS.escape(role)}"]`) as HTMLElement | null)?.focus(); }
  else if (what === "reset") void change({ op: "reset", role }, SAVED);
  else if (what === "add-open") { ui.adding = true; ui.message = ""; ui.error = ""; shell.draw(); document.getElementById("pv-new-name")?.focus(); }
  else if (what === "add-cancel") { ui.adding = false; shell.draw(); }
  else if (what === "add") {
    // The Start from list holds starting points ("start:") and roles to copy; the new role is opened, so what it holds is seen at once.
    const name = value("pv-new-name").trim(), chosen = value("pv-new-from"), start = chosen.startsWith("start:") ? { start: chosen.slice(6) } : { from: chosen };
    void change({ op: "add", name, ...start }, `The role "${name}" was added. Check what it can do below, and change anything that does not fit.`).then((ok) => { if (ok) { ui.adding = false; ui.open = roleSetsOf(ui.type, ...(ui.scope === "org" ? [ui.below, ui.saved] : [ui.saved])).find((r) => r.name === name)?.id ?? ""; shell.draw(); } });
  }
  else if (what === "rename") void change({ op: "rename", role, name: value("pv-rename") }, "The name was saved.");
  // Rule: removing asks first. The server refuses while anyone holds the role.
  else if (what === "remove") removeThen(`the role "${b.dataset.name ?? ""}"`, () => void change({ op: "remove", role }, "The role was removed.").then((ok) => { if (ok) { ui.open = ""; shell.draw(); } }), "", "Remove the role");
});

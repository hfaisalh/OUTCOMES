/**
 * users-events.ts
 *
 * What it does: what happens on the Users page and the password screen (DECISIONS 338): add a person, change a role or partner, switch an account off or on, set a temporary password, remove, and choose or change your own password.
 * Who calls it: loaded by app/main.ts. Depends on: the server calls (app/shared/api.ts), the screen state here, the app state (app/state.ts) and the shell's draw (app/shell.ts).
 * Data flow: a click asks the server; the list of people is then read again from /api/me and the page drawn again. Removing a person asks first. Nothing is kept in the browser.
 */

import { changePassword, fetchMe, userAction } from "../shared/api";
import { shell } from "../shell";
import { state } from "../state";
import { noUsersUi } from "./users-page";

export const usersUi = noUsersUi();
export const pwUi = { error: "" };
const value = (id: string): string => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";
const goHome = (): void => (globalThis as { location?: { assign(u: string): void } }).location?.assign("/app/");

async function run(body: Record<string, unknown>, done: string): Promise<boolean> {
  try {
    await userAction(body);
    const me = await fetchMe();
    if (me) state.me = me;
    usersUi.message = done; usersUi.error = "";
    shell.draw();
    return true;
  } catch (e) {
    usersUi.error = e instanceof Error ? e.message : "That did not work."; usersUi.message = "";
    shell.draw();
    return false;
  }
}

document.addEventListener("change", (e) => {
  const t = e.target as HTMLSelectElement | null;
  const email = t?.dataset?.userRole ?? t?.dataset?.userPartner ?? t?.dataset?.userFunder ?? t?.dataset?.userAccess;
  if (!t || email === undefined) return;
  const cur = state.me?.logins?.find((l) => l.email === email);
  if (!cur) return;
  const role = t.dataset.userRole !== undefined ? t.value : cur.role;
  const partnerId = t.dataset.userPartner !== undefined ? t.value : cur.partnerId ?? "";
  // A funder account (DECISIONS 417): its funder and its level. A new funder account starts with the first funder, so it is never left without one.
  const funderId = t.dataset.userFunder !== undefined ? t.value : cur.funderId ?? (role === "funder" ? state.proposals.funders[0]?.id ?? "" : "");
  const access = t.dataset.userAccess !== undefined ? t.value : cur.access ?? "viewer";
  void run({ action: "user-update", email, role, partnerId, funderId, access }, "Saved.");
});

document.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const pw = t.closest?.("[data-pw]") as HTMLElement | null;
  if (pw) {
    if (pw.dataset.pw === "cancel") { state.gate = "app"; return shell.draw(); }
    const next = value("pw-new");
    if (next !== value("pw-new2")) { pwUi.error = "The two new passwords are not the same."; return shell.draw(); }
    void changePassword(value("pw-cur"), next).then(goHome).catch((err) => { pwUi.error = err instanceof Error ? err.message : "That did not work."; shell.draw(); });
    return;
  }
  const b = t.closest?.("[data-user]") as HTMLElement | null;
  if (!b) return;
  const email = b.dataset.email ?? "";
  switch (b.dataset.user) {
    case "add-open": usersUi.adding = true; usersUi.invite = null; usersUi.message = ""; usersUi.error = ""; return shell.draw();
    case "add-cancel": usersUi.adding = false; return shell.draw();
    case "add": {
      const who = { name: value("us-name").trim(), email: value("us-email").trim().toLowerCase() };
      return void run({ action: "user-add", ...who, role: value("us-role"), partnerId: value("us-partner"), funderId: value("us-funder"), access: value("us-access"), password: value("us-pass") }, "").then((ok) => { if (ok) { usersUi.adding = false; usersUi.invite = who; shell.draw(); } });
    }
    // Rule: if the browser will not copy, the words are selected so the person can copy them.
    case "invite-copy": { const box = document.getElementById("us-invite-text") as HTMLTextAreaElement | null; if (!box) return; return void (navigator.clipboard?.writeText(box.value) ?? Promise.reject(new Error("no clipboard"))).then(() => { b.textContent = "Copied"; }).catch(() => box.select()); }
    case "invite-done": usersUi.invite = null; return shell.draw();
    case "toggle": return void run({ action: "user-active", email, active: b.dataset.on !== "1" }, b.dataset.on === "1" ? "The account was switched off." : "The account was switched on.");
    case "reset-open": usersUi.resetFor = email; usersUi.error = ""; return shell.draw();
    case "reset-cancel": usersUi.resetFor = ""; return shell.draw();
    case "reset": return void run({ action: "user-reset", email, password: value("us-temp") }, "The temporary password was set.").then((ok) => { if (ok) { usersUi.resetFor = ""; shell.draw(); } });
    case "remove": if (globalThis.confirm?.(`Remove ${email}? They will no longer be able to sign in.`) === false) return; return void run({ action: "user-remove", email }, "The person was removed.");
  }
});

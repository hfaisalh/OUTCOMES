/**
 * users-events.ts
 *
 * What it does: what happens on the Users page and the password screen (DECISIONS 338): add a person, change a role or partner, switch an account off or on, set a temporary password, remove, and choose or change your own password.
 * Who calls it: loaded by app/main.ts. Depends on: the server calls (app/shared/api.ts), the screen state here, the app state (app/state.ts) and the shell's draw (app/shell.ts).
 * Data flow: a click asks the server; the list of people is then read again from /api/me and the page drawn again. Removing a person asks first. Nothing is kept in the browser.
 */

import { removeThen } from "../shared/ask";
import { changePassword, fetchMe, userAction } from "../shared/api";
import { shell } from "../shell";
import { state } from "../state";
import { noUsersUi, typeOf, type AccountType } from "./users-page";
import { openOrgRoles } from "../platform/privileges-events";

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
  if (!t) return;
  // Rule (DECISIONS 421): the type comes first; changing it brings that type's roles and organisation fields.
  if (t.dataset?.userType !== undefined) { usersUi.addType = t.value as AccountType; return shell.draw(); }
  if (t.id === "us-org") { for (const el of document.querySelectorAll<HTMLElement>(".us-new")) el.hidden = t.value !== "new"; return; }
  // Rule (DECISIONS 431): one privilege for one person: as the role, always on or always off.
  const lvl = t.dataset?.userLevel;
  if (lvl !== undefined) { const [who, subject] = lvl.split("|"); return void run({ action: "user-exception", email: who, subject, level: t.value }, "Saved. It applies the next time they sign in."); }
  const exc = t.dataset?.userExc;
  if (exc !== undefined) { const [who, privilege] = exc.split("|"); return void run({ action: "user-exception", email: who, privilege, state: t.value }, "Saved. It applies the next time they sign in."); }
  const email = t.dataset?.userRole;
  if (email === undefined) return;
  const cur = state.me?.logins?.find((l) => l.email === email);
  if (!cur) return;
  // A role is chosen within the person's own type: a staff role for the organisation's people, the access of a partner's or funder's person.
  const body = typeOf(cur) === "organisation" ? { role: t.value } : { role: cur.role, partnerId: cur.partnerId ?? "", funderId: cur.funderId ?? "", access: t.value };
  void run({ action: "user-update", email, ...body }, "Saved.");
});

document.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  // Rule (DECISIONS 421): a partner or funder made outside Users can have its administrator invited from its profile: Users opens with the add form ready for it.
  const inv = t.closest?.("[data-invite-admin]") as HTMLElement | null;
  if (inv) {
    document.querySelector<HTMLElement>('[data-pf="cancel"], #prp-root [data-prp="close"]')?.click(); // the window it was pressed in closes
    const type = inv.dataset.inviteAdmin === "funder" ? "funder" : "partner";
    Object.assign(usersUi, { adding: true, addType: type, addOrg: inv.dataset.id ?? "", tab: type, invite: null, message: "", error: "" });
    state.page = "users";
    return shell.draw();
  }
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
    case "tab": usersUi.tab = (b.dataset.tab as AccountType | "roles") ?? "organisation"; usersUi.resetFor = ""; usersUi.adding = false; if (usersUi.tab === "roles") openOrgRoles(); return shell.draw();
    case "add-open": usersUi.adding = true; usersUi.addType = usersUi.tab === "roles" ? "organisation" : usersUi.tab; usersUi.addOrg = ""; usersUi.invite = null; usersUi.message = ""; usersUi.error = ""; return shell.draw();
    case "add-cancel": usersUi.adding = false; return shell.draw();
    case "add": {
      const who = { name: value("us-name").trim(), email: value("us-email").trim().toLowerCase() };
      // Rule (DECISIONS 421): a partner or funder person is the organisation's administrator or another of its roles; "new" makes the partner or funder too.
      const t = usersUi.addType, org = value("us-org");
      const typed = t === "organisation" ? { role: value("us-role") }
        : { role: t, access: value("us-role"), ...(org === "new" ? { newOrgName: value("us-org-name").trim(), newOrgCurrency: value("us-org-cur").trim() } : t === "partner" ? { partnerId: org } : { funderId: org }) };
      return void run({ action: "user-add", ...who, ...typed, password: value("us-pass") }, "").then((ok) => { if (ok) { usersUi.adding = false; usersUi.tab = t; usersUi.invite = who; shell.draw(); } });
    }
    // Rule: if the browser will not copy, the words are selected so the person can copy them.
    case "invite-copy": { const box = document.getElementById("us-invite-text") as HTMLTextAreaElement | null; if (!box) return; return void (navigator.clipboard?.writeText(box.value) ?? Promise.reject(new Error("no clipboard"))).then(() => { b.textContent = "Copied"; }).catch(() => box.select()); }
    case "invite-done": usersUi.invite = null; return shell.draw();
    case "toggle": return void run({ action: "user-active", email, active: b.dataset.on !== "1" }, b.dataset.on === "1" ? "The account was switched off." : "The account was switched on.");
    case "access": usersUi.accessFor = usersUi.accessFor === email ? "" : email; usersUi.resetFor = ""; return shell.draw();
    case "access-close": usersUi.accessFor = ""; return shell.draw();
    case "reset-open": usersUi.resetFor = email; usersUi.error = ""; return shell.draw();
    case "reset-cancel": usersUi.resetFor = ""; return shell.draw();
    case "reset": return void run({ action: "user-reset", email, password: value("us-temp") }, "The temporary password was set.").then((ok) => { if (ok) { usersUi.resetFor = ""; shell.draw(); } });
    case "remove": return removeThen(email, () => void run({ action: "user-remove", email }, "The person was removed."), "They will no longer be able to sign in.", "Remove this person");
  }
});

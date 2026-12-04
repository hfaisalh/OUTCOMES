/**
 * platform-events.ts
 *
 * What it does: what happens when a platform administrator uses the platform console (DECISIONS 336): load the organisations, switch a feature for one, make a new organisation, open the form and close it.
 * Who calls it: loaded by app/main.ts; main.ts calls loadPlatform when the console opens. Depends on: the server calls (app/shared/api.ts), the screen state here and the shell's draw (app/shell.ts).
 * Data flow: a click asks the server, which answers with the fresh list of organisations; the list is kept in `platformUi` and the page is drawn again. Nothing is kept in the browser.
 */

import { platformAdmins, platformCreateOrg, platformDeleteOrg, platformFeature, platformLog, platformOrgs, platformPeople, platformUpdateOrg, platformWorldStep } from "./../shared/api";
import { shell } from "../shell";
import { noPlatformUi } from "./platform-page";
import { loadLinks } from "./links-events";
import { loadPrivileges } from "./privileges-events";

export const platformUi = noPlatformUi();
const fail = (e: unknown): void => { platformUi.error = e instanceof Error ? e.message : "That did not work."; platformUi.message = ""; shell.draw(); };
const value = (id: string): string => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";

export async function loadPlatform(): Promise<void> {
  try {
    platformUi.orgs = (await platformOrgs()).orgs; platformUi.loaded = true; platformUi.error = "";
    shell.draw();
    [platformUi.log, platformUi.admins] = await Promise.all([platformLog().then((r) => r.log), platformAdmins().then((r) => r.admins)]);
  } catch (e) { return fail(e); }
  shell.draw();
}

document.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement | null;
  const f = t?.dataset?.platFeature;
  if (!t || f === undefined) return;
  const [org, id] = f.split("|") as [string, string];
  void platformFeature(org, id, t.checked).then(async (r) => { platformUi.orgs = r.orgs; platformUi.message = "Saved."; platformUi.error = ""; platformUi.log = (await platformLog()).log; shell.draw(); }).catch(fail);
});

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-plat]") as HTMLElement | null;
  if (!b) return;
  const what = b.dataset.plat;
  if (what === "tab") { const t = b.dataset.tab; platformUi.tab = t === "privileges" || t === "activity" || t === "links" ? t : "orgs"; shell.draw(); if (t === "privileges") void loadPrivileges(); else if (t === "links") void loadLinks(); else if (t === "activity") void platformLog().then((r) => { platformUi.log = r.log; shell.draw(); }).catch(fail); }
  // Rule (DECISIONS 438): a test world is made one step at a time, each step shown as it finishes, so a slow step never looks stuck.
  else if (what === "world") {
    if (platformUi.worldBusy || globalThis.confirm?.("Make a test world? It adds three sandboxes filled with invented data: a funding organisation, its super partner and that organisation's own partner.") === false) return;
    Object.assign(platformUi, { world: [], worldBusy: true, message: "", error: "" }); shell.draw();
    void (async () => {
      try {
        let step: string | undefined = "make", world: number | undefined;
        while (step) { const r: Awaited<ReturnType<typeof platformWorldStep>> = await platformWorldStep(step, world); platformUi.world.push(r.words); world = r.world; step = r.next; shell.draw(); }
        platformUi.orgs = (await platformOrgs()).orgs;
      } catch (e) { platformUi.error = e instanceof Error ? e.message : "That did not work."; }
      platformUi.worldBusy = false; shell.draw();
    })();
  }
  else if (what === "kind") { const k = b.dataset.kind; platformUi.kind = k === "production" || k === "stage" || k === "test" ? k : "all"; shell.draw(); }
  // Rule (DECISIONS 469): making a Stage live asks in the panel first; only Yes does it, and it keeps everything the Stage holds.
  else if (what === "go-live" || what === "go-live-no") { if (platformUi.detail) platformUi.detail.goLive = what === "go-live"; shell.draw(); }
  else if (what === "go-live-yes") {
    const id = b.dataset.org ?? "", org = platformUi.orgs.find((o) => o.id === id);
    void platformUpdateOrg(id, org?.name ?? "", "production", true).then(async (r) => { platformUi.orgs = r.orgs; if (platformUi.detail) platformUi.detail.goLive = false; platformUi.message = `${org?.name ?? "The organisation"} is now live.`; platformUi.error = ""; platformUi.log = (await platformLog()).log; shell.draw(); }).catch(fail);
  }
  else if (what === "new") { platformUi.invite = null; platformUi.creating = true; platformUi.message = ""; platformUi.error = ""; shell.draw(); }
  else if (what === "cancel") { platformUi.creating = false; shell.draw(); }
  else if (what === "close" || what === "close-overlay") { if (what === "close-overlay" && e.target !== b) return; platformUi.detail = null; platformUi.message = ""; platformUi.error = ""; shell.draw(); } // a click on the dimmed page closes the window; a click inside it does not
  else if (what === "details") {
    const id = b.dataset.org ?? "";
    // Rule (DECISIONS 511): the details open in a window over the list, with the people in their own tab.
    platformUi.detail = { id, people: [], loaded: false }; platformUi.creating = false; platformUi.message = ""; platformUi.error = ""; shell.draw();
    void platformPeople(id).then((r) => { if (platformUi.detail?.id === id) { platformUi.detail = { ...platformUi.detail, people: r.people, loaded: true }; shell.draw(); } }).catch(fail);
  }
  else if (what === "delete") {
    const id = b.dataset.org ?? "";
    // Rule (DECISIONS 448): the person types the word DELETE. The server is still told which organisation is meant, and checks it.
    if (value("plat-del").trim().toUpperCase() !== "DELETE") { if (platformUi.detail) platformUi.detail.delError = "Type DELETE to confirm. Deleting cannot be undone."; return shell.draw(); }
    void platformDeleteOrg(id, id, (document.getElementById("plat-del-linked") as HTMLInputElement | null)?.checked === true)
      .then(async (r) => { platformUi.orgs = r.orgs; platformUi.detail = null; platformUi.message = r.deleted.length === 1 ? "The sandbox was deleted." : `${r.deleted.length} sandboxes were deleted.`; platformUi.error = ""; platformUi.log = (await platformLog()).log; shell.draw(); }).catch((e: unknown) => { if (platformUi.detail) platformUi.detail.delError = e instanceof Error ? e.message : "That did not work."; shell.draw(); }); // Rule: a refusal shows beside the Delete button, where the person is looking
  }
  else if (what === "save") {
    const id = b.dataset.org ?? "";
    void platformUpdateOrg(id, value("plat-dname"), value("plat-dkind"), false, value("plat-drel")).then(async (r) => { platformUi.orgs = r.orgs; platformUi.message = "Saved."; platformUi.error = ""; platformUi.log = (await platformLog()).log; shell.draw(); }).catch(fail);
  }
  // Rule: if the browser will not copy, the words are selected so the person can copy them.
  else if (what === "invite-copy") { const box = document.getElementById("us-invite-text") as HTMLTextAreaElement | null; if (box) void (navigator.clipboard?.writeText(box.value) ?? Promise.reject(new Error("no clipboard"))).then(() => { b.textContent = "Copied"; }).catch(() => box.select()); }
  else if (what === "invite-done") { platformUi.invite = null; shell.draw(); }
  else if (what === "create") {
    const who = { name: value("plat-aname").trim(), email: value("plat-aemail").trim().toLowerCase() };
    void platformCreateOrg({ name: value("plat-name"), kind: value("plat-kind"), relation: value("plat-rel"), adminName: value("plat-aname"), adminEmail: value("plat-aemail"), adminPassword: value("plat-apass") })
      .then(async (r) => { platformUi.orgs = r.orgs; platformUi.creating = false; platformUi.invite = who; platformUi.message = "The organisation was made."; platformUi.error = ""; platformUi.log = (await platformLog()).log; shell.draw(); }).catch(fail);
  }
});

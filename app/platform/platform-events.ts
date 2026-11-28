/**
 * platform-events.ts
 *
 * What it does: what happens when a platform administrator uses the platform console (DECISIONS 336): load the organisations, switch a feature for one, make a new organisation, open the form and close it.
 * Who calls it: loaded by app/main.ts; main.ts calls loadPlatform when the console opens. Depends on: the server calls (app/shared/api.ts), the screen state here and the shell's draw (app/shell.ts).
 * Data flow: a click asks the server, which answers with the fresh list of organisations; the list is kept in `platformUi` and the page is drawn again. Nothing is kept in the browser.
 */

import { platformCreateOrg, platformFeature, platformOrgs } from "./../shared/api";
import { shell } from "../shell";
import { noPlatformUi } from "./platform-page";

export const platformUi = noPlatformUi();
const fail = (e: unknown): void => { platformUi.error = e instanceof Error ? e.message : "That did not work."; platformUi.message = ""; shell.draw(); };
const value = (id: string): string => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";

export async function loadPlatform(): Promise<void> {
  try { platformUi.orgs = (await platformOrgs()).orgs; platformUi.loaded = true; platformUi.error = ""; } catch (e) { return fail(e); }
  shell.draw();
}

document.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement | null;
  const f = t?.dataset?.pfFeature;
  if (!t || f === undefined) return;
  const [org, id] = f.split("|") as [string, string];
  void platformFeature(org, id, t.checked).then((r) => { platformUi.orgs = r.orgs; platformUi.message = "Saved."; platformUi.error = ""; shell.draw(); }).catch(fail);
});

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-pf]") as HTMLElement | null;
  if (!b) return;
  const what = b.dataset.pf;
  if (what === "new") { platformUi.creating = true; platformUi.message = ""; platformUi.error = ""; shell.draw(); }
  else if (what === "cancel") { platformUi.creating = false; shell.draw(); }
  else if (what === "create") {
    void platformCreateOrg({ id: value("pf-id"), name: value("pf-name"), kind: value("pf-kind"), adminName: value("pf-aname"), adminEmail: value("pf-aemail"), adminPassword: value("pf-apass") })
      .then((r) => { platformUi.orgs = r.orgs; platformUi.creating = false; platformUi.message = "The organisation was made. Open it, and give its administrator the email and temporary password."; platformUi.error = ""; shell.draw(); }).catch(fail);
  }
});

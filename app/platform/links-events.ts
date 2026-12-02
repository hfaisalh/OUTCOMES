/**
 * links-events.ts
 *
 * What it does: what happens on the Links tab of the platform console (DECISIONS 436): load the links, choose the organisation that funds (which brings its partners), make a link, remove one, and switch whether the funding organisation sees the super partner's own partners.
 * Who calls it: loaded by platform-events.ts, which calls loadLinks when the tab opens. Depends on: the server calls (app/shared/api.ts), the screen state (links-ui.ts) and the shell's draw.
 * Data flow: every change asks the server, which answers with the links and the organisations again; they are kept in `linksUi` and the page is drawn again. Nothing is kept in the browser.
 */

import { platformLinkChange, platformLinks } from "../shared/api";
import { shell } from "../shell";
import { linksUi } from "./links-ui";

const fail = (e: unknown): void => { linksUi.error = e instanceof Error ? e.message : "That did not work."; linksUi.message = ""; shell.draw(); };
const value = (id: string): string => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";

export async function loadLinks(): Promise<void> {
  try { linksUi.data = await platformLinks(); linksUi.loaded = true; linksUi.error = ""; } catch (e) { return fail(e); }
  shell.draw();
}
async function change(body: Record<string, unknown>, done: string): Promise<void> {
  try { linksUi.data = await platformLinkChange(body); linksUi.message = done; linksUi.error = ""; } catch (e) { return fail(e); }
  shell.draw();
}

document.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement | null;
  if (t?.dataset?.linkUp !== undefined) { linksUi.upOrg = t.value; linksUi.message = ""; linksUi.error = ""; return shell.draw(); }
  if (t?.dataset?.linkSee !== undefined) void change({ action: "platform-link-see", id: t.dataset.linkSee, on: t.checked }, "Saved.");
});

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-link]") as HTMLElement | null;
  if (!b || b.dataset.link === undefined || b.tagName !== "BUTTON") return;
  if (b.dataset.link === "add") void change({ action: "platform-link-add", upOrg: linksUi.upOrg, partnerId: value("lk-partner"), downOrg: value("lk-down"), currency: value("lk-cur") }, "The link was made. Assign a gift to that partner and it is offered to its organisation.").then(() => { if (!linksUi.error) linksUi.upOrg = ""; shell.draw(); });
  // Rule: removing asks first. Gifts already handed over stay where they are.
  else if (b.dataset.link === "remove") { if (globalThis.confirm?.(`Remove the link between ${b.dataset.words ?? "these organisations"}? Gifts already handed over stay where they are.`) === false) return; void change({ action: "platform-link-remove", id: b.dataset.id ?? "" }, "The link was removed."); }
});

/**
 * links-events.ts
 *
 * What it does: what happens on the Links tab of the platform console (DECISIONS 436, 437): load the links, remove one, and switch whether the funding organisation sees the super partner's own partners.
 * Who calls it: loaded by platform-events.ts, which calls loadLinks when the tab opens. Depends on: the server calls (app/shared/api.ts), the screen state (links-ui.ts) and the shell's draw.
 * Data flow: every change asks the server, which answers with the links and the organisations again; they are kept in `linksUi` and the page is drawn again. Nothing is kept in the browser.
 */

import { removeThen } from "../shared/ask";
import { platformLinkChange, platformLinks } from "../shared/api";
import { shell } from "../shell";
import { linksUi } from "./links-ui";

const fail = (e: unknown): void => { linksUi.error = e instanceof Error ? e.message : "That did not work."; linksUi.message = ""; shell.draw(); };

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
  if (t?.dataset?.linkSee !== undefined) void change({ action: "platform-link-see", id: t.dataset.linkSee, on: t.checked }, "Saved.");
});

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-link]") as HTMLElement | null;
  if (!b || b.dataset.link === undefined || b.tagName !== "BUTTON") return;
  // Rule: removing asks first. Gifts already handed over stay where they are.
  if (b.dataset.link === "remove") removeThen(`the link between ${b.dataset.words ?? "these organisations"}`, () => void change({ action: "platform-link-remove", id: b.dataset.id ?? "" }, "The link was removed."), "Gifts already handed over stay where they are.", "Remove the link");
});

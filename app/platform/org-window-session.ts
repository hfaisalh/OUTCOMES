/**
 * org-window-session.ts
 *
 * What it does: draws the window of one organisation (DECISIONS 511) outside the platform console's page, so it eases in once and a redraw after a save does not lose it; keeps the scroll place and what is being typed; remembers its tab; closes on Esc.
 * Who calls it: app/draw/draw.ts, after the platform console is drawn (renderOrgWindow). Depends on: the console's screen state (platform-events.ts), the window helpers (shared/windows.ts) and the window drawing (org-window.ts).
 * Data flow: platformUi.detail says which organisation is open; the window is drawn from it and from the list of organisations as the server last sent it.
 */

import { shell } from "../shell";
import { dropWindow, putWindow } from "../shared/windows";
import { platformUi } from "./platform-events";
import { orgWindowHtml, type OrgTab } from "./org-window";

// The boxes a person may be typing in when the window is drawn again.
const TYPED = ["plat-dname", "plat-del"];

export function renderOrgWindow(): void {
  let root = document.getElementById("org-root");
  const d = platformUi.detail, o = d ? platformUi.orgs.find((x) => x.id === d.id) : undefined;
  if (!d || !o) { platformUi.detail = null; return dropWindow(root); }
  if (!root) { root = document.createElement("div"); root.id = "org-root"; document.body.appendChild(root); }
  const opening = root.innerHTML === "";
  const keep = [...(root.querySelectorAll?.(".pf-body") ?? [])].map((b) => b.scrollTop);
  const typed = TYPED.map((id) => (root?.querySelector?.(`#${id}`) as HTMLInputElement | null)?.value);
  putWindow(root, orgWindowHtml(o, d, platformUi.message, platformUi.error));
  if (opening) return;
  [...(root.querySelectorAll?.(".pf-body") ?? [])].forEach((b, i) => { b.scrollTop = keep[i] ?? 0; });
  TYPED.forEach((id, i) => { const box = root?.querySelector?.(`#${id}`) as HTMLInputElement | null; if (box && typed[i] !== undefined) box.value = typed[i] ?? ""; });
}

// Rule: the listeners are added only where there is a page, so this file can be loaded in a test.
const page = (globalThis as { document?: Document }).document;

// The tab chosen stays chosen when the window is drawn again (a switch flipped, a save).
page?.addEventListener("click", (e) => {
  const tab = (e.target as HTMLElement).closest?.('[data-wtab^="org:"]') as HTMLElement | null;
  if (tab && platformUi.detail) platformUi.detail.tab = (tab.dataset["wtab"] ?? "").split(":")[1] as OrgTab;
});
page?.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && platformUi.detail) { platformUi.detail = null; shell.draw(); }
});

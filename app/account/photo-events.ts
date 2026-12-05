/**
 * photo-events.ts
 *
 * What it does: opens the Profile photo window from the account menu and handles it (DECISIONS 535): choose a picture, remove it, save.
 * Who calls it: app/main.ts (installPhotoEvents, once). Depends on: app/shared/picture-file.ts (makes the picture small), app/shared/api.ts (setPhoto, fetchMe), the shared windows and the shell to redraw the top bar.
 * Data flow: a file -> a small square picture in the browser -> on Save, { action: "photo-set", photo } -> who-am-I read again, so the top bar and menu show it.
 *
 * Rules:
 * - Rule: nothing is sent until Save. Cancel leaves the saved photo as it was.
 */

import { fetchMe, setPhoto } from "../shared/api";
import { squareFromFile } from "../shared/picture-file";
import { dropWindow, putWindow } from "../shared/windows";
import { shell } from "../shell";
import { state } from "../state";
import { photoWindowHtml } from "./photo-window";

// The window's own state: `pending` is the picture chosen and not saved (undefined: nothing changed, "": remove it).
const ui = { open: false, pending: undefined as string | undefined, saving: false, error: "" };

function render(): void {
  let root = document.getElementById("photo-root");
  if (!root) { root = document.createElement("div"); root.id = "photo-root"; document.body.appendChild(root); }
  if (!ui.open || !state.me) return dropWindow(root);
  putWindow(root, photoWindowHtml({ name: state.me.name, shown: ui.pending ?? state.me.photo ?? "", changed: ui.pending !== undefined, saving: ui.saving, error: ui.error }));
}
function close(): void { ui.open = false; ui.pending = undefined; ui.error = ""; render(); }

async function save(): Promise<void> {
  if (ui.pending === undefined) return;
  ui.saving = true; ui.error = ""; render();
  try {
    await setPhoto(ui.pending);
    const me = await fetchMe();
    if (me) state.me = me;
    ui.saving = false;
    close();
    shell.draw();
  } catch (e) { ui.saving = false; ui.error = e instanceof Error ? e.message : "That did not work."; render(); }
}

export function installPhotoEvents(): void {
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement;
    if (t?.id !== "ph-file") return;
    const file = t.files?.[0];
    if (!file) return;
    void squareFromFile(file, "cover").then((src) => { ui.pending = src; ui.error = ""; render(); }).catch((err) => { ui.error = err instanceof Error ? err.message : "That picture could not be read."; render(); });
  });
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest?.("[data-photo],[data-action=profile-photo]") as HTMLElement | null;
    if (!el) return;
    if (el.dataset?.["action"] === "profile-photo") { state.topMenu = ""; ui.open = true; ui.pending = undefined; ui.error = ""; shell.draw(); return render(); }
    const what = el.dataset?.["photo"];
    if (what === "close") return close();
    if (what === "remove") { ui.pending = ""; ui.error = ""; return render(); }
    if (what === "save") void save();
  });
}

/**
 * profile-events.ts
 *
 * What it does: what happens on the Profile card of the Organisation page (DECISIONS 452): choosing or removing the logo, and Save.
 * Who calls it: loaded by app/main.ts. Depends on: the shell's outcomeChange (app/shell.ts), its last error, and the logo size rule in modules/32-org-profile/profile.ts.
 * Data flow: the logo is read in the browser and shown at once; nothing is sent until Save, which checks the typed details with the same rules as the server and then sends them (and the logo only when it changed) as profile-set.
 */

import { cleanProfile, MAX_LOGO_CHARS } from "../../modules/32-org-profile/profile";
import { shell } from "../shell";

// The logo chosen but not saved yet: undefined means unchanged, "" means remove it.
let pendingLogo: string | undefined;
const el = <T extends HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;
const typed = (id: string): string => el<HTMLInputElement>(`op-${id}`)?.value ?? "";
function say(text: string): void { const e = el("op-err"); if (e) { e.textContent = text; e.hidden = text === ""; } }
function showLogo(src: string): void {
  const box = el("op-logo-box");
  if (!box) return;
  box.replaceChildren();
  if (src === "") { const none = document.createElement("span"); none.className = "muted"; none.textContent = "No logo"; box.append(none); }
  else { const img = document.createElement("img"); img.src = src; img.alt = "The logo you chose"; box.append(img); }
  const remove = el("op-logo-remove");
  if (remove) remove.hidden = src === "";
}

// --- Choosing a logo ---
document.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement;
  if (t?.id !== "op-logo-file") return;
  const file = t.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const src = String(reader.result ?? "");
    // Rule: the same limit as the server, said here first so a big picture is not uploaded for nothing.
    if (src.length > MAX_LOGO_CHARS) { say("The logo is too big. Use a picture under 200 KB."); t.value = ""; return; }
    say("");
    pendingLogo = src;
    showLogo(src);
  };
  reader.readAsDataURL(file);
});

// --- Remove and Save ---
document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-profile]") as HTMLElement | null;
  if (!b) return;
  if (b.dataset.profile === "logo-remove") { pendingLogo = ""; showLogo(""); return; }
  if (b.dataset.profile !== "save") return;
  const profile = { name: typed("name"), legalName: typed("legalName"), regNumber: typed("regNumber"), country: typed("country"), currency: typed("currency"), website: typed("website"), sites: typed("sites"), careEmail: typed("careEmail"), carePhone: typed("carePhone"), ...(pendingLogo !== undefined ? { logo: pendingLogo } : {}) };
  // Rule: the same check as the server runs here first, so a mistake is said beside the form and nothing typed is lost.
  const check = cleanProfile(profile);
  if ("error" in check) { say(check.error); return; }
  void shell.outcomeChange({ action: "profile-set", profile }).then(() => {
    const err = shell.lastError();
    if (err === "") pendingLogo = undefined;
    // The page was drawn again, so the note and the error are written on the new card.
    say(err);
    const note = el("op-note");
    if (note) note.textContent = err === "" ? "Saved." : "";
  });
});

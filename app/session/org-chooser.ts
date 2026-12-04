/**
 * org-chooser.ts
 *
 * What it does: asks a person who belongs to several organisations where they want to work, straight after they sign in (DECISIONS 473, 483), as Facebook asks which page you are acting for.
 * Who calls it: app/session/boot.ts, once the server has said who is signed in. Depends on: switchOrg (app/shared/api.ts) and the page. The HTML is pure and tested.
 * Data flow: the person's organisations and their names in; a small window. Choosing the one they are in closes it; choosing another asks the server for a session there and reloads.
 *
 * Rules:
 * - Rule: it is asked once for each sign-in, not on every reload: the answer is remembered for the browser tab and forgotten on sign-out.
 * - Rule: a platform administrator is not asked: they have the console. A person with one organisation is not asked.
 * - Rule: Escape or a click outside means "carry on where I am". Nothing is ever switched without a press on a name.
 */

import { switchOrg } from "../shared/api";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const FLAG = "outcomes.orgChosen";
type Who = { platform?: boolean; org?: string; orgs?: string[]; orgLabels?: Record<string, string> };

// --- The window's HTML (pure, tested) ---
export const shouldAsk = (me: Who, asked: boolean): boolean => !asked && me.platform !== true && (me.orgs ?? []).length > 1;

export function orgChoiceHtml(orgs: string[], labels: Record<string, string>, current: string): string {
  const rows = orgs.map((o) => `<button type="button" class="oc-org${o === current ? " oc-here" : ""}" data-choose-org="${esc(o)}"><span class="oc-name">${esc(labels[o] ?? o)}</span><span class="oc-note">${o === current ? "You are here. Carry on" : "Switch to this one"}</span></button>`).join("");
  return `<h3 class="oc-h" id="oc-h">Where do you want to work?</h3><p class="muted oc-p">You belong to ${orgs.length} organisations with this sign-in. You can switch at any time from your account menu.</p><div class="oc-list">${rows}</div>`;
}

// --- Asking ---
const store = (): Storage | undefined => { try { return (globalThis as { sessionStorage?: Storage }).sessionStorage; } catch { return undefined; } };
/** Forgets the answer, so the next sign-in in this tab asks again. Called on sign-out. */
export const forgetOrgChoice = (): void => { try { store()?.removeItem(FLAG); } catch { /* a browser that keeps nothing simply asks again */ } };

export function offerOrgChoice(me: Who): void {
  const doc = (globalThis as { document?: Document }).document, s = store();
  if (!doc?.body || !shouldAsk(me, s?.getItem(FLAG) === "1")) return;
  try { s?.setItem(FLAG, "1"); } catch { /* asked again next time, which is harmless */ }
  const box = doc.createElement("dialog");
  box.className = "ask-pop oc-pop";
  box.setAttribute("aria-labelledby", "oc-h");
  box.innerHTML = orgChoiceHtml(me.orgs ?? [], me.orgLabels ?? {}, me.org ?? "");
  box.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-choose-org]") as HTMLElement | null;
    if (e.target === box) return box.close();
    if (!b) return;
    const org = b.dataset.chooseOrg ?? "";
    if (org === me.org) return box.close();
    b.setAttribute("disabled", "");
    void switchOrg(org).then(() => (globalThis as { location?: { assign(u: string): void } }).location?.assign("/app/")).catch(() => box.close());
  });
  box.addEventListener("close", () => box.remove());
  doc.body.appendChild(box);
  if (typeof box.showModal === "function") box.showModal(); else box.remove();
}

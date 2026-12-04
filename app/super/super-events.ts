/**
 * super-events.ts
 *
 * What it does: what happens around super partners (DECISIONS 436, 437): on the "Sent to you" card, delegate a batch, say it cannot be taken, and accept or decline a request to be a super partner; in a partner's window, the Super partner switch opens its popup, where it is given its own organisation or one it already has is asked (DECISIONS 444); and anywhere, switch between a person's two views.
 * Who calls it: loaded by app/main.ts. Depends on: the server call for changes (app/shared/api.ts), the app state, reloading everything (app/session/live.ts) and the shell's draw.
 * Data flow: a click sends `sup-accept` or `sup-refuse` with the keys of the batch's waiting gifts. After the answer everything is read again, so the accepted gifts show in Gifts and the card shows only what still waits.
 */

import { changeOutcomes, superOrgAction, switchSide } from "../shared/api";
import { leaveSuperPlan } from "./after-save";
import { NEW_PARTNER } from "./partner-block";
import { reloadLive } from "../session/live";
import { shell } from "../shell";
import { state } from "../state";

const keysOf = (link: string, batch: number): string[] => state.incoming.filter((b) => b.link === link && b.batch === batch).flatMap((b) => b.gifts).filter((g) => g.state === "waiting").map((g) => g.key);

async function answer(body: Record<string, unknown>): Promise<void> {
  try { state.incomingNote = (await changeOutcomes(body)).message ?? "Done."; await reloadLive(); } catch (e) { state.incomingNote = e instanceof Error ? e.message : "That did not work."; }
  shell.draw();
}

// A change to the links themselves: the answer is said on the page it was made from, then everything is read again.
async function linkChange(body: Record<string, unknown>, say: (words: string) => void): Promise<void> {
  try { say((await superOrgAction(body)).message ?? "Done."); await reloadLive(); } catch (e) { say(e instanceof Error ? e.message : "That did not work."); }
  shell.draw();
}

document.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  // One sign-in, two views: the answer is a new session, so the app is opened again in it.
  if ((t.closest?.("[data-action]") as HTMLElement | null)?.dataset.action === "switch-side") return void switchSide().then(() => (globalThis as { location?: { assign(u: string): void } }).location?.assign("/app/")).catch((err: unknown) => { state.message = err instanceof Error ? err.message : "That did not work."; shell.draw(); });
  // A partner's profile: make it a super partner.
  const o = t.closest?.("[data-sup-org]") as HTMLElement | null;
  if (o) {
    const partnerId = o.dataset.partner ?? "", what = o.dataset.supOrg;
    const pop = document.getElementById(`sup-pop-${partnerId}`) as HTMLDialogElement | null, err = document.getElementById(`sup-pop-err-${partnerId}`);
    // Rule (DECISIONS 444): the switch itself changes nothing. It opens the popup and stays off until the server says pending or approved.
    if (what === "withdraw-open") { if (err) err.hidden = true; return void pop?.showModal?.(); }
    if (what === "open") { e.preventDefault(); if (err) err.hidden = true; return void pop?.showModal?.(); }
    if (what === "close") return void pop?.close?.();
    const typed = (key: string): string => (document.getElementById(`sup-${key}-${partnerId}`) as HTMLInputElement | null)?.value ?? "";
    // Rule (DECISIONS 445): its own organisation is named here, and a partner with no administrator yet is given one from the three fields (they are not drawn when it has one).
    const admin = document.getElementById(`sup-aemail-${partnerId}`) ? { admin: { name: typed("aname"), email: typed("aemail"), password: typed("apass") } } : {};
    const body = what === "withdraw" ? { action: "super-withdraw", partnerId } : what === "make" ? { action: "super-make", partnerId, orgName: typed("oname"), relation: (document.querySelector(`input[name="sup-rel-${partnerId}"]:checked`) as HTMLInputElement | null)?.value ?? "external", sites: typed("sites"), ...admin } : { action: "super-request", partnerId, code: typed("code") };
    // A new partner is saved first: the plan is left for the save, which runs it once the partner has its id (after-save.ts).
    if (partnerId === NEW_PARTNER) { leaveSuperPlan(body); pop?.close?.(); return void (document.querySelector('[data-pf="save"]') as HTMLElement | null)?.click(); }
    // A refusal is said inside the popup, which stays open to put it right. A yes closes it: everything is read again and the switch is drawn orange or green.
    return void superOrgAction(body).then(async (r) => { state.message = r.message ?? "Done."; await reloadLive(); shell.draw(); }).catch((x: unknown) => { const words = x instanceof Error ? x.message : "That did not work."; if (err) { err.textContent = words; err.hidden = false; } else { state.message = words; shell.draw(); } });
  }
  const b = t.closest?.("[data-sup]") as HTMLElement | null;
  if (!b) return;
  if (b.dataset.sup === "link-accept" || b.dataset.sup === "link-decline") return void linkChange({ action: b.dataset.sup === "link-accept" ? "super-accept" : "super-decline", id: b.dataset.id ?? "" }, (words) => { state.incomingNote = words; });
  const link = b.dataset.supLink ?? "", batch = Number(b.dataset.batch), box = document.getElementById(`sup-refuse-${b.dataset.for ?? ""}`);
  if (b.dataset.sup === "accept") void answer({ action: "sup-accept", link, keys: keysOf(link, batch) });
  else if (b.dataset.sup === "refuse-open" && box) { box.hidden = false; box.querySelector("input")?.focus(); }
  else if (b.dataset.sup === "refuse-cancel" && box) box.hidden = true;
  else if (b.dataset.sup === "refuse") void answer({ action: "sup-refuse", link, keys: keysOf(link, batch), reason: (document.getElementById(`sup-reason-${b.dataset.for ?? ""}`) as HTMLInputElement | null)?.value ?? "" });
});

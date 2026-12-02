/**
 * super-events.ts
 *
 * What it does: what happens around super partners (DECISIONS 436, 437): on the "Sent to you" card, delegate a batch, say it cannot be taken, and accept or decline a request to be a super partner; on a partner's profile, give it its own organisation or ask one it already has; and anywhere, switch between a person's two views.
 * Who calls it: loaded by app/main.ts. Depends on: the server call for changes (app/shared/api.ts), the app state, reloading everything (app/session/live.ts) and the shell's draw.
 * Data flow: a click sends `sup-accept` or `sup-refuse` with the keys of the batch's waiting gifts. After the answer everything is read again, so the accepted gifts show in Gifts and the card shows only what still waits.
 */

import { changeOutcomes, superOrgAction, switchSide } from "../shared/api";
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
    const partnerId = o.dataset.partner ?? "", say = (words: string): void => { state.message = words; };
    if (o.dataset.supOrg === "make") { if (globalThis.confirm?.("Give this partner its own organisation? Its administrator will run it. This cannot be undone from here.") === false) return; return void linkChange({ action: "super-make", partnerId }, say); }
    return void linkChange({ action: "super-request", partnerId, code: (document.getElementById(`sup-code-${partnerId}`) as HTMLInputElement | null)?.value ?? "" }, say);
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

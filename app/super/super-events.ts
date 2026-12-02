/**
 * super-events.ts
 *
 * What it does: what happens on the "Sent to you" card of a super partner (DECISIONS 436): accept a batch, open and close the reason box, and say a batch cannot be taken.
 * Who calls it: loaded by app/main.ts. Depends on: the server call for changes (app/shared/api.ts), the app state, reloading everything (app/session/live.ts) and the shell's draw.
 * Data flow: a click sends `sup-accept` or `sup-refuse` with the keys of the batch's waiting gifts. After the answer everything is read again, so the accepted gifts show in Gifts and the card shows only what still waits.
 */

import { changeOutcomes } from "../shared/api";
import { reloadLive } from "../session/live";
import { shell } from "../shell";
import { state } from "../state";

const keysOf = (link: string, batch: number): string[] => state.incoming.filter((b) => b.link === link && b.batch === batch).flatMap((b) => b.gifts).filter((g) => g.state === "waiting").map((g) => g.key);

async function answer(body: Record<string, unknown>): Promise<void> {
  try { state.incomingNote = (await changeOutcomes(body)).message ?? "Done."; await reloadLive(); } catch (e) { state.incomingNote = e instanceof Error ? e.message : "That did not work."; }
  shell.draw();
}

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-sup]") as HTMLElement | null;
  if (!b) return;
  const link = b.dataset.supLink ?? "", batch = Number(b.dataset.batch), box = document.getElementById(`sup-refuse-${b.dataset.for ?? ""}`);
  if (b.dataset.sup === "accept") void answer({ action: "sup-accept", link, keys: keysOf(link, batch) });
  else if (b.dataset.sup === "refuse-open" && box) { box.hidden = false; box.querySelector("input")?.focus(); }
  else if (b.dataset.sup === "refuse-cancel" && box) box.hidden = true;
  else if (b.dataset.sup === "refuse") void answer({ action: "sup-refuse", link, keys: keysOf(link, batch), reason: (document.getElementById(`sup-reason-${b.dataset.for ?? ""}`) as HTMLInputElement | null)?.value ?? "" });
});

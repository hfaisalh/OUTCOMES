/**
 * funder-org-events.ts
 *
 * What it does: the button "Give it its own organisation" on a funder's Details tab (DECISIONS 503).
 * Who calls it: loaded by app/main.ts. Depends on: the server call for links (app/shared/api.ts), reloading everything (app/session/live.ts),
 * the proposals windows' redraw and the app state.
 * Data flow: what was typed in the form of app/super/funder-block.ts is sent as super-make-funder. A refusal is said inside the form, which
 * stays as typed. A yes reads everything again, so the funder's window shows its organisation.
 */

import { superOrgAction } from "../shared/api";
import { renderProposals } from "../proposals/proposals-events";
import { reloadLive } from "../session/live";
import { state } from "../state";

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-sup-funder]") as HTMLButtonElement | null;
  if (!b) return;
  const funderId = b.dataset.supFunder ?? "", id = `f-${funderId}`;
  const typed = (key: string): string => (document.getElementById(`sup-${key}-${id}`) as HTMLInputElement | null)?.value ?? "";
  const err = document.getElementById(`sup-fnd-err-${id}`);
  const relation = (document.querySelector(`input[name="sup-rel-${id}"]:checked`) as HTMLInputElement | null)?.value ?? "external";
  b.disabled = true; // one press makes one organisation
  void superOrgAction({ action: "super-make-funder", funderId, orgName: typed("oname"), relation, sites: typed("sites"), admin: { name: typed("aname"), email: typed("aemail"), password: typed("apass") } })
    .then(async (r) => { state.message = r.message ?? "Done."; await reloadLive(); renderProposals(); })
    .catch((x: unknown) => { b.disabled = false; if (err) { err.textContent = x instanceof Error ? x.message : "That did not work."; err.hidden = false; } });
});

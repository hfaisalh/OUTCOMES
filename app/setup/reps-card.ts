/**
 * reps-card.ts
 *
 * What it does: the Reps card on the Organisation page (DECISIONS 504): each rep the gifts name, how many gifts they brought in, and their standing.
 * Who calls it: app/setup/organisation-page.ts. Depends on: the rules in modules/34-reps/reps.ts and esc from app/shared/pages.ts. Pure: a View in, HTML out.
 * Data flow: the register is filled by the pick-up from the gifts' rep contact ID and arrives with the organisation's data; nothing is typed here.
 * UX: the standing shows both choices so the structure is plain, with Caution switched off and the reason said once under the list.
 */

import { CAUTION_OPEN, REP_STANDINGS, mayChoose, sortedReps, standingLabel, standingOf, type Rep } from "../../modules/34-reps/reps";
import { esc, type View } from "../shared/pages";

// --- One rep's standing: both choices shown, only the allowed ones can be picked ---
function standingChoice(rep: Rep): string {
  const now = standingOf(rep);
  const one = (s: (typeof REP_STANDINGS)[number]): string => {
    const off = !mayChoose(s);
    return `<label class="rep-st${off ? " off" : ""}"${off ? ` title="Not available yet"` : ""}><input type="radio" name="rep-st-${esc(rep.id)}" value="${s}"${s === now ? " checked" : ""}${off ? " disabled" : ""}><span>${standingLabel(s)}</span></label>`;
  };
  return `<fieldset class="rep-sts"><legend class="sr-only">Standing of ${esc(rep.name || rep.id)}</legend>${REP_STANDINGS.map(one).join("")}</fieldset>`;
}

// --- The card ---
export function repsCard(v: View): string {
  // The register is saved, so the card is only for an organisation that is signed in.
  if (!v.live) return "";
  const reps = sortedReps(v.reps);
  const gifts = new Map<string, number>();
  for (const w of v.workOrders) if (w.repId) gifts.set(w.repId, (gifts.get(w.repId) ?? 0) + 1);
  const rows = reps.map((r) => `<tr><td><b>${esc(r.name || "No name given")}</b></td><td><code>${esc(r.id)}</code></td><td class="n">${gifts.get(r.id) ?? 0}</td><td>${standingChoice(r)}</td></tr>`).join("");
  const list = reps.length === 0
    ? `<p class="rep-empty muted">No reps yet. A rep appears here by itself when a gift arrives that names them. Most gifts come with no rep, and that is fine.</p>`
    : `<div class="tablewrap"><table class="rep-list"><thead><tr><th>Rep</th><th>CRM contact ID</th><th class="n">Gifts</th><th>Standing</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  return `<div class="card reps" id="org-reps"><div class="op-head"><h2>Reps</h2><span class="pill">${reps.length} ${reps.length === 1 ? "rep" : "reps"}</span></div>
    <p class="muted">The people who bring gifts in: a representative who collects a donor's money, or a call centre rep who enters the order. A rep is a contact in the CRM, so nothing is typed here.</p>
    ${list}
    ${CAUTION_OPEN ? "" : `<p class="muted rep-note">Every rep is Trusted for now. Caution cannot be chosen until its rules are agreed.</p>`}</div>`;
}

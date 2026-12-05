/**
 * links-page.ts
 *
 * What it does: the Links tab of the platform console (DECISIONS 436, a monitor since DECISIONS 437): every super partner link between organisations, who made it and when, whether it is only asked for, the one switch a link has, and a way to remove it. Links are made by an organisation, from a partner's profile.
 * Who calls it: app/platform/platform-page.ts. Depends on: the link and organisation names the server sends (app/shared/api.ts), the shared switch and the date helper. Pure: the screen state in, HTML out.
 * Data flow: the buttons are handled in app/platform/links-events.ts, which asks the server and draws again from its answer.
 *
 * UX: each link reads as a sentence across its row ("this organisation funds, through its partner, which runs"); removing asks first and says the gifts already handed over stay.
 */

import type { PlatformLinks } from "../shared/api";
import { shortDateTime } from "../shared/dates";
import { switchHtml } from "../shared/switch";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export interface LinksUi { loaded: boolean; data: PlatformLinks; message: string; error: string }
export const noLinksUi = (): LinksUi => ({ loaded: false, data: { links: [], orgs: [] }, message: "", error: "" });

export function linksHtml(ui: LinksUi): string {
  const notes = `${ui.message ? `<div class="note" role="status">${esc(ui.message)}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}`;
  if (!ui.loaded) return `${notes}<div class="card empty">Loading the links.</div>`;
  const { links, orgs } = ui.data;
  const org = (id: string) => orgs.find((o) => o.id === id);
  const name = (id: string): string => org(id)?.name ?? id;
  const rows = links.map((l) => `<tr><th scope="row"><b>${esc(name(l.upOrg))}</b></th><td>${esc(org(l.upOrg)?.partners.find((p) => p.id === l.partnerId)?.name ?? l.partnerId)}</td><td><b>${esc(name(l.downOrg))}</b>${l.status === "pending" ? ' <span class="pill unrouted">Asked, not accepted yet</span>' : ""}</td>
    <td>${switchHtml({ label: "Sees the super partner's own partners", on: l.seePartners, attrs: `data-link-see="${esc(l.id)}"`, compact: true, hint: "Off: the organisation that funds never sees who the super partner hands the work to. The super partner registers its own partners and approves their due diligence." })}</td>
    <td>${esc(shortDateTime(l.at))}<div class="muted">${esc(l.by)}</div></td><td><button type="button" data-link="remove" data-id="${esc(l.id)}" data-words="${esc(`${name(l.upOrg)} and ${name(l.downOrg)}`)}">Remove</button></td></tr>`).join("");
  return `${notes}
    <section class="card" aria-labelledby="lk-h"><h2 id="lk-h">Super partner links <span class="muted">(${links.length})</span></h2>
      <p class="muted">A super partner is a partner that runs its own organisation on Amal Platform. An organisation makes the link from the partner's profile; this list is to watch every link and to remove one. For each batch the super partner delivers the work itself or delegates it to its own partners. It never sees the donors.</p>
      ${links.length === 0 ? '<div class="empty">No links yet. An organisation makes one from a partner\'s profile.</div>' : `<div class="tablewrap"><table class="pf-table"><thead><tr><th>This organisation funds</th><th>through its partner</th><th>which runs</th><th>Sees its partners</th><th>Made</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>`}</section>`;
}

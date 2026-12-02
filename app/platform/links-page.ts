/**
 * links-page.ts
 *
 * What it does: the Links tab of the platform console (DECISIONS 436): the super partner links between organisations. A link says that a partner of one organisation runs its own organisation, so gifts assigned to that partner are handed over to it. The tab lists the links, makes one (the organisation that funds, its partner, the partner's own organisation) and removes one, and holds the one switch a link has.
 * Who calls it: app/platform/platform-page.ts. Depends on: the link and organisation names the server sends (app/shared/api.ts), the shared switch and the date helper. Pure: the screen state in, HTML out.
 * Data flow: the buttons are handled in app/platform/links-events.ts, which asks the server and draws again from its answer.
 *
 * UX: the three choices are in the order they are said ("this organisation funds, through this partner, that organisation"); the partner list follows the first organisation chosen; removing asks first and says the gifts already handed over stay.
 */

import type { PlatformLinks } from "../shared/api";
import { shortDateTime } from "../shared/dates";
import { switchHtml } from "../shared/switch";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export interface LinksUi { loaded: boolean; data: PlatformLinks; upOrg: string; message: string; error: string }
export const noLinksUi = (): LinksUi => ({ loaded: false, data: { links: [], orgs: [] }, upOrg: "", message: "", error: "" });

export function linksHtml(ui: LinksUi): string {
  const notes = `${ui.message ? `<div class="note" role="status">${esc(ui.message)}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}`;
  if (!ui.loaded) return `${notes}<div class="card empty">Loading the links.</div>`;
  const { links, orgs } = ui.data;
  const org = (id: string) => orgs.find((o) => o.id === id);
  const name = (id: string): string => org(id)?.name ?? id;
  const rows = links.map((l) => `<tr><th scope="row"><b>${esc(name(l.upOrg))}</b></th><td>${esc(org(l.upOrg)?.partners.find((p) => p.id === l.partnerId)?.name ?? l.partnerId)}</td><td><b>${esc(name(l.downOrg))}</b></td>
    <td>${switchHtml({ label: "Sees the super partner's own partners", on: l.seePartners, attrs: `data-link-see="${esc(l.id)}"`, compact: true, hint: "Off: the organisation that funds never sees who the super partner hands the work to. The super partner registers its own partners and approves their due diligence." })}</td>
    <td>${esc(shortDateTime(l.at))}<div class="muted">${esc(l.by)}</div></td><td><button type="button" data-link="remove" data-id="${esc(l.id)}" data-words="${esc(`${name(l.upOrg)} and ${name(l.downOrg)}`)}">Remove</button></td></tr>`).join("");
  const options = (list: { id: string; name: string }[], chosen: string, first: string): string => `<option value="">${first}</option>${list.map((o) => `<option value="${esc(o.id)}"${o.id === chosen ? " selected" : ""}>${esc(o.name)}</option>`).join("")}`;
  const partners = org(ui.upOrg)?.partners ?? [];
  return `${notes}
    <section class="card" aria-labelledby="lk-h"><h2 id="lk-h">Super partner links <span class="muted">(${links.length})</span></h2>
      <p class="muted">A super partner is a partner that runs its own organisation on OUTCOMES. Gifts assigned to it are handed over: it accepts them, they appear in its own Gifts, and it assigns them to its own partners. It never sees the donors.</p>
      ${links.length === 0 ? '<div class="empty">No links yet.</div>' : `<div class="tablewrap"><table class="pf-table"><thead><tr><th>This organisation funds</th><th>through its partner</th><th>which runs</th><th>Sees its partners</th><th>Made</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>`}</section>
    <section class="card" aria-labelledby="lk-ah"><h2 id="lk-ah">Make a link</h2>
      <div class="pf-grid">
        <label class="wf-field"><span>The organisation that funds</span><select id="lk-up" data-link-up>${options(orgs, ui.upOrg, "Choose an organisation")}</select></label>
        <label class="wf-field"><span>Its partner that runs its own organisation</span><select id="lk-partner"${ui.upOrg ? "" : " disabled"}>${options(partners, "", ui.upOrg ? (partners.length ? "Choose a partner" : "This organisation has no partners yet") : "Choose the organisation first")}</select></label>
        <label class="wf-field"><span>That partner's own organisation</span><select id="lk-down">${options(orgs.filter((o) => o.id !== ui.upOrg), "", "Choose an organisation")}</select></label>
        <label class="wf-field"><span>Currency they are paid in</span><input id="lk-cur" maxlength="3" value="GBP" autocomplete="off"></label>
      </div>
      <p class="muted">Making the link adds the first organisation as a funder in the second, so the two can agree prices and proposals there. Nothing is handed over until a gift is assigned to the partner and accepted.</p>
      <div class="actions"><button type="button" class="primary" data-link="add">Make the link</button></div></section>`;
}

/**
 * profile-card.ts
 *
 * What it does: the Profile card at the top of the Organisation page (DECISIONS 452): the organisation's own details, in three short groups (who you are, where you work, how donors reach you) with its logo.
 * Who calls it: app/setup/organisation-page.ts. Depends on: the rules in modules/32-org-profile/profile.ts and esc from app/shared/pages.ts. Pure: a View in, HTML out.
 * Data flow: the saved name and profile fill the form; Save is handled in app/setup/profile-events.ts, which sends what was typed to the server.
 * UX: needed fields are marked in words and with a star; what is missing is said at the top; the logo shows as soon as it is chosen; one Save button.
 */

import { profileGaps } from "../../modules/32-org-profile/profile";
import { esc, type View } from "../shared/pages";

// The sites seen on this organisation's CRM gifts so far, most common first, so the codes need not be guessed (DECISIONS 500).
function sitesSeen(v: View): string {
  const n = new Map<string, number>();
  for (const w of v.workOrders) if (!w.source && w.site) n.set(w.site, (n.get(w.site) ?? 0) + 1);
  const seen = [...n.entries()].sort((a, b) => b[1] - a[1]).map(([s, c]) => `${s} (${c})`).join(", ");
  return `Country codes as the CRM gives them, such as GB or US. Gifts from any other site are left out. Empty means every site.${seen ? ` In your gifts now: ${seen}.` : ""}`;
}

// Suggestions only: any country and any three-letter currency can be typed.
export const CURRENCY_HINTS = ["GBP", "USD", "EUR", "CAD", "AUD", "NOK", "SEK", "DKK", "PKR", "INR", "BDT", "ZAR", "KES", "TRY", "MYR"];
export const COUNTRY_HINTS = ["United Kingdom", "United States", "Canada", "Australia", "France", "Netherlands", "Norway", "Sweden", "Denmark", "Germany", "Spain", "Italy", "Ireland", "Pakistan", "India", "Bangladesh", "South Africa", "Kenya", "Turkey", "Malaysia"];

const star = '<abbr title="needed" aria-hidden="true">*</abbr>';
const field = (id: string, label: string, value: string, o: { needed?: boolean; type?: string; list?: string; max: number; hint?: string; place?: string }): string =>
  `<label class="wf-field"><span>${esc(label)}${o.needed ? ` ${star}` : ""}</span><input id="op-${id}" type="${o.type ?? "text"}" value="${esc(value)}" maxlength="${o.max}"${o.list ? ` list="${o.list}"` : ""}${id === "currency" ? " data-currency" : ""}${o.place ? ` placeholder="${esc(o.place)}"` : ""}${o.needed ? ' required aria-required="true"' : ""} autocomplete="off">${o.hint ? `<small class="muted">${esc(o.hint)}</small>` : ""}</label>`;

export function profileCard(v: View): string {
  // The profile is saved, so the card is only for an organisation that is signed in.
  if (!v.live) return "";
  const p = v.orgProfile ?? {};
  const gaps = profileGaps(v.orgName, p);
  const status = gaps.length === 0 ? `<span class="pill ready">Complete</span>` : `<span class="pill unrouted">Still needed: ${esc(gaps.join(", "))}</span>`;
  return `<div class="card op" id="org-profile"><div class="op-head"><h2>Profile</h2>${status}</div>
    <p class="muted">Who this organisation is. The name is shown on every screen and on donor reports; the rest is used on proposals, agreements and reports as those are set up. Fields with a star are needed.</p>
    <div class="op-grid">
      <fieldset class="op-set"><legend>Who you are</legend>
        ${field("name", "Name people know you by", v.orgName ?? "", { needed: true, max: 80 })}
        ${field("legalName", "Legal name", p.legalName ?? "", { max: 120, hint: "As on your registration, if different." })}
        ${field("regNumber", "Registration number", p.regNumber ?? "", { max: 40, hint: "Charity or company number." })}
      </fieldset>
      <fieldset class="op-set"><legend>Where you work</legend>
        ${field("country", "Country", p.country ?? "", { needed: true, max: 60, list: "op-countries", hint: "Where the organisation is registered." })}
        ${field("currency", "Main currency", p.currency ?? "", { needed: true, max: 3, list: "op-currencies", place: "GBP", hint: "Type a code or a name and choose from the list. The currency most gifts arrive in." })}
        ${field("sites", "CRM sites this organisation takes", p.sites ?? "", { max: 80, place: "GB", hint: sitesSeen(v) })}
        ${field("website", "Website", p.website ?? "", { max: 200, type: "url", place: "https://" })}
      </fieldset>
      <fieldset class="op-set"><legend>How donors reach you</legend>
        ${field("careEmail", "Donor care email", p.careEmail ?? "", { max: 120, type: "email", hint: "A shared address, not a person's own." })}
        ${field("carePhone", "Donor care phone", p.carePhone ?? "", { max: 40, type: "tel" })}
        <div class="op-logo"><span class="op-logo-l">Logo</span>
          <div class="op-logo-row"><span class="op-logo-box" id="op-logo-box" data-mark="${p.mark ? "1" : ""}">${p.logo ? `<img src="${esc(p.logo)}" alt="Logo of ${esc(v.orgName ?? "the organisation")}">` : `<span class="muted">No logo</span>`}</span>
            <span class="op-logo-acts"><label class="btn-like"><input type="file" id="op-logo-file" accept="image/png,image/jpeg,image/webp" class="sr-only">Choose a picture</label><button type="button" data-profile="logo-remove"${p.logo ? "" : " hidden"} id="op-logo-remove">Remove</button></span></div>
          <small class="muted">PNG, JPEG or WebP, under 200 KB.</small></div>
      </fieldset>
    </div>
    <datalist id="op-countries">${COUNTRY_HINTS.map((c) => `<option value="${esc(c)}">`).join("")}</datalist><datalist id="op-currencies">${CURRENCY_HINTS.map((c) => `<option value="${c}">`).join("")}</datalist>
    <p class="op-err" id="op-err" role="alert" hidden></p>
    <div class="actions"><button type="button" class="primary" data-profile="save">Save profile</button><span class="muted" id="op-note" role="status"></span></div></div>`;
}

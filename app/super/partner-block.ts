/**
 * partner-block.ts
 *
 * What it does: the Super partner switch at the top of a partner's window, and the popup it opens (DECISIONS 437, 444). Off: an ordinary partner; switching it on opens the popup with the two ways to make it a super partner: give it its own organisation (its name, and the person who will run it when the partner has no administrator yet, DECISIONS 445), or ask one it already has by its organisation code. On a new partner the same switch is there, and the popup's buttons save the partner first. Orange: asked, pending the approval of that organisation's administrator. Green: approved, it is a super partner.
 * Who calls it: app/partners/partner-window.ts, in the window's heading. Depends on: the organisation's super partner links as the server sent them (View.superLinks), the shared switch and esc. Pure: the links and the partner in, HTML out.
 * Data flow: the switch and the popup's buttons are handled in app/super/super-events.ts, which asks the server and reads everything again, so the switch is redrawn orange or green.
 *
 * UX: one switch says the state by position, colour and words together (never colour alone); the details are asked in a popup only when wanted, so the profile stays short; the popup is a native dialog, so focus is kept inside it and Escape closes it; an approved link cannot be removed by the organisation, so a green switch is locked and says who can remove it; a pending one has Withdraw beside it, which asks first (DECISIONS 446).
 */

import type { View } from "../shared/pages";
import { esc } from "../shared/pages";
import { switchHtml } from "../shared/switch";
import { ORG_RELATIONS } from "../../modules/20-platform/org-relations";

// Rule (DECISIONS 501): Internal or External is chosen as the organisation is made. Internal is offered only to an internal organisation; External is the choice already made, so nothing is shared by accident.
export function relationChoice(id: string, mayInternal: boolean): string {
  const one = (r: (typeof ORG_RELATIONS)[number]): string => { const off = r.id === "internal" && !mayInternal; return `<label class="sup-rel${off ? " off" : ""}"><input type="radio" name="sup-rel-${id}" value="${r.id}"${r.id === "external" ? " checked" : ""}${off ? " disabled" : ""}><span><b>${r.label}</b><small class="muted">${r.what}</small></span></label>`; };
  return `<fieldset class="sup-rels"><legend>This organisation is</legend>${ORG_RELATIONS.map(one).join("")}${mayInternal ? "" : `<small class="muted">Only an internal organisation can make an internal one. The AMAL Platform administrator can change this later.</small>`}</fieldset>
    ${mayInternal ? `<label class="wf-field"><span>CRM sites it takes (internal only)</span><input id="sup-sites-${id}" autocomplete="off" placeholder="US" maxlength="80"><small class="muted">Country codes as the CRM gives them. With these, an internal organisation reads the shared CRM connection from the start, with no key to type. Leave empty to set it up later.</small></label>` : ""}`;
}

type Mine = NonNullable<NonNullable<View["superLinks"]>["partners"]>[number] | undefined;
const mineOf = (links: View["superLinks"], partnerId: string): Mine => (links?.partners ?? []).find((p) => p.partnerId === partnerId);
const LOCKED = "Only the AMAL Platform administrator can remove this (Platform settings, Links).";

// --- The switch, in the heading of the partner's window ---
// Rule (DECISIONS 444): off, orange while its organisation's administrator has not accepted, green once approved.
export function superSwitch(links: View["superLinks"], partnerId: string): string {
  const mine = mineOf(links, partnerId);
  if (!mine) return `<span class="sup-sw">${switchHtml({ label: "Super partner", on: false, attrs: `data-sup-org="open" data-partner="${esc(partnerId)}" aria-haspopup="dialog"`, hint: "Switch on to make this partner a super partner: a partner that runs its own organisation on AMAL Platform" })}</span>`;
  const pending = mine.pending === true;
  return `<span class="sup-sw ${pending ? "pending" : "approved"}">${switchHtml({ label: "Super partner", on: true, disabled: true, hint: LOCKED })}<span class="pill ${pending ? "unrouted" : "ready"}" title="${pending ? `${esc(mine.name)} has been asked. It is a super partner once that organisation's administrator accepts.` : `Runs its own organisation, ${esc(mine.name)}. For each batch it chooses to deliver the work itself or to delegate it to its own partners.`}">${pending ? "Pending approval" : "Approved"}: ${esc(mine.name)}</span>${pending ? `<button type="button" class="linkbtn" data-sup-org="withdraw-open" data-partner="${esc(partnerId)}" aria-haspopup="dialog">Withdraw</button>` : ""}</span>`;
}

// --- The popup the switch opens ---
// Rule (DECISIONS 437, 445): the two ways to make a partner a super partner. Its own organisation is named here and needs someone to run it: the partner's administrator, or the person entered here, who becomes that administrator.
// `admins` are the names of the partner's administrators. `partnerId` is NEW_PARTNER while the partner is still being made: the buttons then save the partner first.
export const NEW_PARTNER = "new";
export function superPopup(links: View["superLinks"], partnerId: string, admins: string[]): string {
  const asked = mineOf(links, partnerId);
  // Rule (DECISIONS 446): a pending request can be withdrawn by the organisation that made it, after it says it is sure.
  if (asked?.pending) return `<dialog class="sup-pop" id="sup-pop-${esc(partnerId)}" aria-labelledby="sup-pop-h-${esc(partnerId)}"><h3 id="sup-pop-h-${esc(partnerId)}">Withdraw the request?</h3>
    <p class="muted"><b>${esc(asked.name)}</b> has not accepted yet. Withdrawing takes the request off its screen and switches Super partner off for this partner. You can ask again later.</p>
    <p class="note warnnote" id="sup-pop-err-${esc(partnerId)}" role="alert" hidden></p>
    <div class="actions"><button type="button" data-sup-org="close" data-partner="${esc(partnerId)}">Keep it</button><button type="button" class="danger" data-sup-org="withdraw" data-partner="${esc(partnerId)}">Yes, withdraw</button></div></dialog>`;
  if (asked) return "";
  const id = esc(partnerId), fresh = partnerId === NEW_PARTNER, save = fresh ? "Save the partner and " : "";
  const field = (key: string, label: string, extra = ""): string => `<label class="wf-field"><span>${label}</span><input id="sup-${key}-${id}" autocomplete="off"${extra}></label>`;
  const who = admins.length ? `<p class="muted">Run by its administrator${admins.length === 1 ? "" : "s"}: <b>${admins.map(esc).join(", ")}</b>, with the same sign-in.</p>`
    : `<p class="muted">The person who will run it. They become this partner's administrator, with one sign-in for both. AMAL Platform does not email them: give them the temporary password yourself, and they choose their own at the first sign-in.</p>
      <div class="sup-grid">${field("aname", "Administrator's name")}${field("aemail", "Their email", ' type="email"')}${field("apass", "Temporary password (12 or more characters)", ' type="password" autocomplete="new-password"')}</div>`;
  return `<dialog class="sup-pop" id="sup-pop-${id}" aria-labelledby="sup-pop-h-${id}"><h3 id="sup-pop-h-${id}">Make this partner a super partner</h3>
    <p class="muted">A super partner runs its own organisation on AMAL Platform. For each batch it chooses to deliver the work itself, as now, or to delegate it to its own partners there. It never sees your donors.</p>
    <details class="sup-way" name="sup-way-${id}" open><summary>It has no organisation yet</summary>
      ${field("oname", "Organisation's name", ' placeholder="The same as the partner\'s name"')}${who}
      ${relationChoice(id, links?.internal === true)}
      <p class="muted">This is approved at once, and cannot be undone from here.</p>
      <button type="button" class="primary" data-sup-org="make" data-partner="${id}">${save ? `${save}give` : "Give"} it its own organisation</button></details>
    <details class="sup-way" name="sup-way-${id}"><summary>It already has an organisation</summary>
      ${field("code", "Its organisation code, from the AMAL Platform administrator")}
      <p class="muted">It stays pending until that organisation's administrator accepts.</p>
      <button type="button" data-sup-org="request" data-partner="${id}">${save ? `${save}ask` : "Ask"} it to accept</button></details>
    <p class="note warnnote" id="sup-pop-err-${id}" role="alert" hidden></p>
    <div class="actions"><button type="button" data-sup-org="close" data-partner="${id}">Cancel</button></div></dialog>`;
}

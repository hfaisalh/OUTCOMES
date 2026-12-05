/**
 * funder-block.ts
 *
 * What it does: on a funder's Details tab, the part about the funder's own organisation (DECISIONS 503): a line saying it has one, or a
 * folded form to give it one (its name, the person who will run it, Internal or External, and for an internal one its CRM sites).
 * Who calls it: app/proposals/funder-window.ts. Depends on: the organisation's links as the server sent them (View.superLinks),
 * the Internal and External choice of app/super/partner-block.ts, and esc. Pure: the links and the funder in, HTML out.
 * Data flow: the button is handled in app/super/funder-org-events.ts, which asks the server (super-make-funder) and reads everything again.
 *
 * UX: folded away until wanted, so the profile stays short; every field labelled; the temporary password is a password box; the refusal is
 * said inside the form, which keeps what was typed.
 */

import type { View } from "../shared/pages";
import { esc } from "../shared/pages";
import { relationChoice } from "./partner-block";

export function funderOrgBlock(links: View["superLinks"], funderId: string, funderName: string): string {
  const has = (links?.funders ?? []).find((f) => f.funderId === funderId);
  if (has) return `<p class="fnd-org"><span class="pill ready">Own organisation</span> ${esc(funderName)} runs its own organisation on Amal Platform, <b>${esc(has.name)}</b>, and assigns gifts to you as its super partner.</p>`;
  const id = `f-${esc(funderId)}`;
  const field = (key: string, label: string, extra = ""): string => `<label class="wf-field"><span>${label}</span><input id="sup-${key}-${id}" autocomplete="off"${extra}></label>`;
  return `<details class="sup-way fnd-org"><summary>Give this funder its own organisation</summary>
    <p class="muted">For a sister office or another organisation that funds you. It gets its own Amal Platform organisation, with you as its partner: it assigns gifts to you there, and they arrive here as its batches. This funder, its prices and its proposals stay as they are.</p>
    ${field("oname", "Organisation's name", ` placeholder="${esc(funderName)}"`)}
    <div class="sup-grid">${field("aname", "Its administrator's name")}${field("aemail", "Their email", ' type="email"')}${field("apass", "Temporary password (12 or more characters)", ' type="password" autocomplete="new-password"')}</div>
    <p class="muted">Amal Platform does not email them: give them the temporary password yourself. A person who already uses Amal Platform keeps their own password.</p>
    ${relationChoice(id, links?.internal === true)}
    <p class="note warnnote" id="sup-fnd-err-${id}" role="alert" hidden></p>
    <p class="muted">This is done at once, and cannot be undone from here.</p>
    <button type="button" class="primary" data-sup-funder="${esc(funderId)}">Give it its own organisation</button></details>`;
}

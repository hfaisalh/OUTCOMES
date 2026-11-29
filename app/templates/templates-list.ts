/**
 * templates-list.ts
 *
 * What it does: the list of the organisation's templates on the Templates page (DECISIONS 350), with the buttons to make a new one and to add the starter templates that are not there yet.
 * Who calls it: templates-page.ts. Depends on: the starters (modules/22-templates/starters/index.ts) and the shared helpers. Pure: the saved templates in, HTML out.
 * Data flow: the saved list comes from the server's answer (or the demo's state); a click on a row is handled by templates-events.ts.
 *
 * Rule: a template that is open is marked in words ("open") as well as by its look.
 */

import { KINDS } from "../../modules/22-templates/validate";
import { STARTERS } from "../../modules/22-templates/starters";
import type { Template } from "../../modules/22-templates/templates";
import { shortDateTime } from "../shared/dates";
import { esc } from "../shared/pages";

export function listHtml(list: Template[], open: string): string {
  const kind = (id: string): string => KINDS.find((k) => k.id === id)?.label ?? id;
  const missing = STARTERS.filter((s) => !list.some((t) => t.starter === s.key));
  const rows = list.map((t) => `<li><button type="button" class="tp-item${t.id === open ? " on" : ""}" data-tpl="open" data-id="${esc(t.id)}"${t.id === open ? ' aria-current="true"' : ""}><b>${esc(t.name)}</b><span class="muted">${esc(kind(t.kind))} &middot; version ${t.version} &middot; ${esc(shortDateTime(t.updatedAt))}</span></button></li>`).join("");
  return `<div class="card tp-list"><div class="pf-head"><h2>Templates <span class="muted">(${list.length})</span></h2></div>
    <div class="actions"><button class="primary" type="button" data-tpl="new">New template</button>${missing.length > 0 ? `<button type="button" data-tpl="starters">${list.length === 0 ? "Add the starter templates" : "Add the missing starters"}</button>` : ""}</div>
    ${list.length === 0 ? '<div class="empty">No templates yet. Add the three starters to begin from a working example, or make a new one.</div>' : `<ul class="tp-items">${rows}</ul>`}</div>`;
}

/**
 * templates-list.ts
 *
 * What it does: the list of the organisation's templates on the Templates page (DECISIONS 350), with the buttons to make a new one and to load the full set of starters (only the ones that are not there yet), with a line on each template saying which workflows use it.
 * Who calls it: templates-page.ts. Depends on: the starters (modules/22-templates/starters/index.ts) and the shared helpers. Pure: the saved templates in, HTML out.
 * Data flow: the saved list comes from the server's answer (or the demo's state); a click on a row is handled by templates-events.ts.
 *
 * Rule: a template that is open is marked in words ("open") as well as by its look.
 */

import { KINDS } from "../../modules/22-templates/validate";
import { STARTERS } from "../../modules/22-templates/starters";
import { slotInfo, type Slot } from "../../modules/22-templates/choice";
import type { Template } from "../../modules/22-templates/templates";
import { shortDateTime } from "../shared/dates";
import { esc } from "../shared/pages";

export type Used = Record<string, { workflow: string; slot: Slot }[]>;

// Where a template is used, in words: the first three workflows, then how many more, and what for when it is not their report. The whole list is the hover text.
const usedNames = (uses: Used[string]): string[] => [...new Set(uses.map((u) => (u.slot === "report" ? u.workflow : `${u.workflow} (${slotInfo(u.slot).label.toLowerCase()})`)))];
const usedLine = (uses: Used[string] | undefined): string => {
  if (uses === undefined || uses.length === 0) return "Not used by a workflow yet";
  const names = usedNames(uses);
  return `Used by ${names.slice(0, 3).join(", ")}${names.length > 3 ? ` and ${names.length - 3} more` : ""}`;
};

export function listHtml(list: Template[], open: string, used: Used = {}): string {
  const kind = (id: string): string => KINDS.find((k) => k.id === id)?.label ?? id;
  const missing = STARTERS.filter((s) => !list.some((t) => t.starter === s.key));
  const rows = list.map((t) => `<li><button type="button" class="tp-item${t.id === open ? " on" : ""}" data-tpl="open" data-id="${esc(t.id)}"${t.id === open ? ' aria-current="true"' : ""}><b>${esc(t.name)}</b><span class="muted">${esc(kind(t.kind))} &middot; version ${t.version} &middot; ${esc(shortDateTime(t.updatedAt))}</span><span class="muted tp-used" title="${esc(used[t.id] === undefined ? "" : `Used by ${usedNames(used[t.id] as Used[string]).join(", ")}`)}">${esc(usedLine(used[t.id]))}</span></button></li>`).join("");
  return `<div class="card tp-list"><div class="pf-head"><h2>Templates <span class="muted">(${list.length})</span></h2></div>
    <div class="actions"><button class="primary" type="button" data-tpl="new">New template</button>${missing.length > 0 ? `<button type="button" data-tpl="starters">Load the full set</button>` : ""}</div>
    ${list.length === 0 ? '<div class="empty">No templates yet. Load the full set of nine to begin: reports, notes about payments and renewals, and a feedback request. Every workflow then finds its own, or make a new one.</div>' : `<ul class="tp-items">${rows}</ul>`}</div>`;
}

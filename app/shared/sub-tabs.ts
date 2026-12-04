/**
 * sub-tabs.ts
 *
 * What it does: splits a long form into sections shown one at a time, as a row of small tabs above the form (DECISIONS 369). The form is written in one piece with a marker `<!--sub:id-->` where each section starts, and this file turns the markers into tabs and panels.
 * Who calls it: the partner profile (app/partners/partner-form.ts) and the project form (app/projects/project-form.ts). app/shared/window-tabs-events.ts reacts to the clicks. Depends on: window-tabs.ts. Pure: a string in, a string out.
 * Data flow: the form HTML with markers, and the section names in order, go in; the HTML before the first marker, then the strip and one panel per section, come out.
 *
 * Rule: every panel is drawn and the others only hidden, so a field in another section keeps what was typed and is still read when the form is saved.
 */

import { windowTabs, winPanel } from "./window-tabs";

// --- Split and rebuild ---
// `together`: a short form whose sections all fit on a wide window. There the tabs are not shown and every section is, side by side (DECISIONS 491). A narrow window and a phone keep the tabs.
export function subTabs(win: string, subject: string, html: string, labels: Record<string, string>, together = false): string {
  const parts = html.split(/<!--sub:([a-z]+)-->/);
  const before = parts[0] ?? "";
  const panels: { id: string; html: string }[] = [];
  for (let i = 1; i < parts.length; i += 2) panels.push({ id: parts[i] ?? "", html: parts[i + 1] ?? "" });
  if (panels.length === 0) return html;
  const first = panels[0]?.id ?? "";
  const strip = windowTabs(win, subject, panels.map((p) => ({ id: p.id, label: labels[p.id] ?? p.id })), first, "Sections of this form", "pf-subtabs win-tabs");
  return `${before}<div class="pf-sub${together ? " pf-together" : ""}">${strip}${panels.map((p) => `<div class="pf-subpanel" data-title="${labels[p.id] ?? p.id}" ${winPanel(win, p.id, first)}>${p.html}</div>`).join("")}</div>`;
}

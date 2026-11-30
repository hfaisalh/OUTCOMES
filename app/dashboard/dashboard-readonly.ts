/**
 * dashboard-readonly.ts
 *
 * What it does: the Dashboard for a person who may only see dashboards (DECISIONS 379): the same figures, with nothing that leads to a page or a change they may not open.
 * Who calls it: app/draw/page-body.ts. Depends on: nothing. Pure: HTML in, HTML out.
 * Data flow: the dashboard's HTML in; the same HTML with its links switched off and the editing buttons removed.
 */

export function readOnlyDashboard(html: string): string {
  return `<div class="dash-readonly">${html
    .replace(/<button type="button"[^>]*data-action="ar-open"[^>]*>[^<]*<\/button>/g, "")
    .replace(/ data-page="[^"]*"/g, " disabled data-nolink")
    .replace(" Click a stage to see the work behind it.", "")}</div>`;
}

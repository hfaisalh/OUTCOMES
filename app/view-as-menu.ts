/**
 * view-as-menu.ts
 *
 * What it does: the "Look at the app as" part of the staff user menu (DECISIONS 255): one button for each partner, so a person testing can see the partner's own screen in one press, without signing out and in again.
 * Who calls it: app/main.ts, inside the user menu, only for a person the server says may switch (it sends `partners` to a person who may change settings). Depends on: nothing. Pure: it takes the list and returns HTML.
 * Data flow: a button carries the partner's id in data-partner. main.ts calls switchView (app/portal/partner-session.ts), the server answers with a session for that view, and the page reloads into it. The partner screen has a Back to staff button.
 */

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function viewAsMenu(partners: { id: string; name: string }[] | undefined, funders: { id: string; name: string }[] = []): string {
  // Rule (DECISIONS 418): funders too, so their screen can be tested without making an account.
  const asFunder = funders.length ? `<details class="popdet"><summary>Look at the app as a funder<span class="pm-tag">testing</span></summary>${funders.map((f) => `<button class="item" data-action="view-as-funder" data-funder="${esc(f.id)}">${esc(f.name)}</button>`).join("")}</details>` : "";
  if (!partners || partners.length === 0) return asFunder;
  // Layout: six or more partners would fill the menu, so they sit in a closed group that opens on demand.
  return `<details class="popdet"><summary>Look at the app as a partner<span class="pm-tag">testing</span></summary>${partners.map((p) => `<button class="item" data-action="view-as" data-partner="${esc(p.id)}">${esc(p.name)}</button>`).join("")}</details>${asFunder}`;
}

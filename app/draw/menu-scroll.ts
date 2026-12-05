/**
 * menu-scroll.ts
 *
 * What it does: on a phone, where the menu is one row that scrolls sideways, keeps the entry of the page a person is on in view (DECISIONS 542).
 * Who calls it: app/draw/draw.ts, after the shell is drawn. Depends on: the page (the `.nav` row and its `.on` entry). Nothing is saved.
 * Data flow: the drawn menu -> its sideways scroll position.
 *
 * Rules:
 * - Rule: only the menu row moves. The page itself is never scrolled by this.
 * - Rule: it does nothing where the menu is not a sideways row (a wide screen), or where the entry is already in full view.
 */

/** Where the row should sit so the current entry is in the middle, kept inside what the row can scroll. Pure, so it can be tested. */
export function menuScrollFor(row: { width: number; scrollWidth: number; scrollLeft: number }, entry: { left: number; width: number }): number {
  const most = Math.max(0, row.scrollWidth - row.width);
  if (most === 0) return 0;
  const inView = entry.left >= row.scrollLeft && entry.left + entry.width <= row.scrollLeft + row.width;
  if (inView) return row.scrollLeft;
  return Math.min(most, Math.max(0, Math.round(entry.left - (row.width - entry.width) / 2)));
}

/** Moves the menu row, if it is a sideways row, so the current page's entry shows. */
export function showCurrentInMenu(root: ParentNode = document): void {
  const nav = root.querySelector?.<HTMLElement>(".side .nav");
  const on = nav?.querySelector<HTMLElement>("a.on, button.on");
  if (!nav || !on || nav.scrollWidth <= nav.clientWidth + 1) return;
  nav.scrollLeft = menuScrollFor({ width: nav.clientWidth, scrollWidth: nav.scrollWidth, scrollLeft: nav.scrollLeft }, { left: on.offsetLeft - nav.offsetLeft, width: on.offsetWidth });
}

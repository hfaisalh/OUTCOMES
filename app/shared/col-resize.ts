/**
 * col-resize.ts
 *
 * What it does: lets a person drag the edge of a column heading to make the column wider or narrower (DECISIONS 494), and puts the widths back
 * the next time the list is drawn. A double press on the edge gives the column its own width again.
 * Who calls it: app/draw/draw.ts calls `fitColumns` after every draw; app/main.ts calls `installColResize` once. Depends on: person-prefs.ts (where widths are kept).
 * Data flow: a drag on a heading's edge -> the column's width in pixels, kept for that list and that person -> applied to the heading at every draw.
 *
 * Rules:
 * - Rule: a list is known by its page and its place on the page, the same way its sort and hidden columns are.
 * - Rule: a column is never narrower than 48 pixels, so it can always be found and widened again.
 * - Rule: with a mouse only. On a touch screen the edge is not shown: a list there scrolls sideways.
 */

import { setWidth, widthsOf } from "./person-prefs";

const MIN = 48;
const frames = (doc: Document): HTMLElement[] => [...doc.querySelectorAll<HTMLElement>("main.content .listframe")];
const listKey = (page: string, frame: HTMLElement): string => `${page}:${frames(frame.ownerDocument).indexOf(frame)}`;
const setTh = (th: HTMLElement, px: number | null): void => { th.style.width = px === null ? "" : `${px}px`; th.style.minWidth = px === null ? "" : `${px}px`; th.style.maxWidth = px === null ? "" : `${px}px`; };

/** After a draw: every heading gets its edge to drag, and the widths a person set are put back. */
export function fitColumns(page: string): void {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc?.querySelectorAll) return;
  for (const frame of frames(doc)) {
    const widths = widthsOf(listKey(page, frame));
    frame.querySelectorAll<HTMLElement>(":scope > table > thead th, :scope table.giftlist > thead th").forEach((th, i) => {
      if (!th.querySelector(".col-grip") && (th.textContent ?? "").trim() !== "") th.insertAdjacentHTML("beforeend", `<span class="col-grip" data-col="${i}" role="separator" aria-orientation="vertical" title="Drag to change the width. Double press to reset."></span>`);
      const px = widths[String(i)];
      if (px) setTh(th, px);
    });
  }
}

export function installColResize(pageNow: () => string): void {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc?.addEventListener) return;
  let drag: { th: HTMLElement; startX: number; startW: number; list: string; col: number } | null = null;
  const grip = (t: EventTarget | null): HTMLElement | null => (t as HTMLElement | null)?.closest?.(".col-grip") as HTMLElement | null;
  doc.addEventListener("mousedown", (e) => {
    const g = grip(e.target), th = g?.parentElement, frame = g?.closest(".listframe") as HTMLElement | null;
    if (!g || !th || !frame) return;
    e.preventDefault(); e.stopPropagation();
    drag = { th, startX: e.clientX, startW: th.getBoundingClientRect().width, list: listKey(pageNow(), frame), col: Number(g.dataset["col"]) };
    doc.documentElement.classList.add("col-dragging");
  }, true);
  doc.addEventListener("mousemove", (e) => { if (drag) setTh(drag.th, Math.max(MIN, drag.startW + e.clientX - drag.startX)); });
  doc.addEventListener("mouseup", () => {
    if (!drag) return;
    setWidth(drag.list, drag.col, Math.max(MIN, drag.th.getBoundingClientRect().width));
    drag = null;
    doc.documentElement.classList.remove("col-dragging");
  });
  // A press on the edge is never a press on the heading: it must not sort the list.
  doc.addEventListener("click", (e) => { if (grip(e.target)) { e.preventDefault(); e.stopPropagation(); } }, true);
  doc.addEventListener("dblclick", (e) => {
    const g = grip(e.target), th = g?.parentElement, frame = g?.closest(".listframe") as HTMLElement | null;
    if (!g || !th || !frame) return;
    e.preventDefault(); e.stopPropagation();
    setTh(th, null);
    setWidth(listKey(pageNow(), frame), Number(g.dataset["col"]), null);
  }, true);
}

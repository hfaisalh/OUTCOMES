/**
 * list-height.ts
 *
 * What it does: makes a long list scroll inside its own frame, from where it starts to the bottom of the screen (DECISIONS 493), so its column headings
 * stay in view and the tiles and filters above it do not scroll away.
 * Who calls it: app/draw/draw.ts after every draw, and this file itself when the window is resized. Depends on: the page only.
 * Data flow: the place of each list frame on the screen in; a height on that frame out. Nothing is saved.
 *
 * Rules:
 * - Rule: only on a screen wide and tall enough (a desktop). A phone scrolls the whole page as before.
 * - Rule: a frame is never made shorter than six or seven rows. On a short screen the page scrolls as well.
 * - Rule: a list that already fits is left alone, so a short list keeps its natural height.
 */

const MIN = 300; // never squeeze a list below about seven rows
const FOOT = 20; // room left under the frame
export const frameHeight = (top: number, screen: number): number => Math.max(MIN, Math.floor(screen - top - FOOT));

export function fitLists(): void {
  const doc = (globalThis as { document?: Document }).document, win = (globalThis as { innerHeight?: number; innerWidth?: number });
  if (!doc?.querySelectorAll || !win.innerHeight || !win.innerWidth) return;
  const desktop = win.innerWidth >= 1100 && win.innerHeight >= 600;
  doc.querySelectorAll<HTMLElement>("main.content .listframe").forEach((f) => {
    if (!desktop || f.offsetParent === null) { f.style.maxHeight = ""; return; }
    // Measured from the top of the page as it is before any scrolling, so the answer does not change while a person scrolls.
    const top = f.getBoundingClientRect().top + (doc.scrollingElement?.scrollTop ?? 0);
    f.style.maxHeight = `${frameHeight(top, win.innerHeight as number)}px`;
  });
}

let wired = false;
/** Called once: lists are fitted again when the window changes size. */
export function installListHeight(): void {
  const w = globalThis as { addEventListener?: (t: string, f: () => void) => void };
  if (wired || !w.addEventListener) return;
  wired = true;
  let t: ReturnType<typeof setTimeout> | undefined;
  w.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(fitLists, 120); });
}

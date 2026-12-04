/**
 * info.ts
 *
 * What it does: the small "i" button that holds a longer explanation (DECISIONS 485), so a screen shows the fact and keeps the explanation one press away.
 * It opens on a press (so it works on a phone, where nothing can be hovered), on hover with a mouse, and on focus with a keyboard.
 * Who calls it: any page, with `info(text)`. app/main.ts calls `installInfo()` once. Depends on: the page only.
 * Data flow: text in, a button and a hidden note out. Opening places the note beside its button and inside the screen. Nothing is saved.
 *
 * Rules:
 * - Rule: the fact stays on the screen in words. Only the explanation goes behind the button, never the fact itself.
 * - Rule: one note is open at a time. Escape, a press elsewhere, or scrolling closes it.
 * - Rule: the button is at least 24px, 32px on a touch screen, and says what it is to a screen reader.
 */

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/></svg>';

// --- The button (pure) ---
/** `html` is already safe HTML (escape what a person typed before passing it). `about` finishes the sentence "More about ...". */
export const info = (html: string, about = "this"): string =>
  html.trim() === "" ? "" : `<span class="info"><button type="button" class="info-b" data-info aria-expanded="false" aria-label="More about ${esc(about)}">${ICON}</button><span class="info-p" role="note" hidden>${html}</span></span>`;

// --- Behaviour ---
// The note is shown in one floating box at the end of the page, not where it is written: a window that moves or scrolls would otherwise cut it off or misplace it.
type Doc = Document & { __info?: boolean };
const FLOAT = "info-float";
const closeAll = (doc: Document): void => {
  if (typeof doc.getElementById !== "function" || typeof doc.querySelectorAll !== "function") return; // a test page has neither
  doc.getElementById(FLOAT)?.remove();
  doc.querySelectorAll<HTMLElement>('.info-b[aria-expanded="true"]').forEach((b) => { b.setAttribute("aria-expanded", "false"); delete b.parentElement?.dataset["pinned"]; });
};
const isOpen = (wrap: HTMLElement): boolean => wrap.querySelector(".info-b")?.getAttribute("aria-expanded") === "true";
function open(wrap: HTMLElement, pinned: boolean): void {
  const doc = wrap.ownerDocument, b = wrap.querySelector<HTMLElement>(".info-b"), note = wrap.querySelector<HTMLElement>(".info-p");
  if (!b || !note) return;
  closeAll(doc);
  const p = doc.createElement("div");
  p.id = FLOAT; p.className = "info-p"; p.setAttribute("role", "status"); p.innerHTML = note.innerHTML;
  doc.body.appendChild(p);
  if (pinned) wrap.dataset["pinned"] = "1";
  b.setAttribute("aria-expanded", "true");
  // Kept inside the screen on every side: under the button, or above it when there is no room below.
  const r = b.getBoundingClientRect(), vw = doc.documentElement.clientWidth, vh = doc.documentElement.clientHeight;
  const w = Math.min(320, vw - 24);
  p.style.width = `${w}px`;
  p.style.left = `${Math.max(12, Math.min(r.left + r.width / 2 - w / 2, vw - w - 12))}px`;
  const h = p.offsetHeight;
  p.style.top = `${r.bottom + 8 + h > vh - 8 && r.top - 8 - h > 8 ? r.top - 8 - h : r.bottom + 8}px`;
}

export function installInfo(): void {
  const doc = (globalThis as { document?: Doc }).document;
  if (!doc || doc.__info) return;
  doc.__info = true;
  doc.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest?.(`#${FLOAT}`)) return; // a press inside the note leaves it open, so its text can be selected
    const b = t.closest?.(".info-b") as HTMLElement | null, wrap = b?.parentElement ?? null;
    if (!b || !wrap) return closeAll(doc);
    e.preventDefault(); e.stopPropagation();
    if (isOpen(wrap) && wrap.dataset["pinned"] === "1") return closeAll(doc);
    open(wrap, true);
  }, true);
  // A mouse may simply rest on it. A note opened by a press stays until it is closed.
  doc.addEventListener("mouseover", (e) => { const w = (e.target as HTMLElement).closest?.(".info") as HTMLElement | null; if (w && !isOpen(w)) open(w, false); });
  doc.addEventListener("mouseout", (e) => { const w = (e.target as HTMLElement).closest?.(".info") as HTMLElement | null; if (w && isOpen(w) && w.dataset["pinned"] !== "1" && !w.contains(e.relatedTarget as Node | null)) closeAll(doc); });
  doc.addEventListener("focusin", (e) => { const w = (e.target as HTMLElement).closest?.(".info") as HTMLElement | null; if (w && !isOpen(w)) open(w, false); });
  doc.addEventListener("focusout", (e) => { const w = (e.target as HTMLElement).closest?.(".info") as HTMLElement | null; if (w && w.dataset["pinned"] !== "1") closeAll(doc); });
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(doc); });
  doc.addEventListener("scroll", (e) => { if ((e.target as HTMLElement | null)?.id !== FLOAT) closeAll(doc); }, true);
}

/**
 * dialog-focus.ts
 *
 * What it does: the keyboard rules every window shares, in one place (DECISIONS 400): when a window opens, the keyboard moves into it; when it is redrawn and the keyboard was lost, it goes back in; Esc cancels a window that has no Esc of its own.
 * Who calls it: app/main.ts, once (installDialogFocus). Depends on: the browser only.
 * Data flow: watches the page for windows appearing; moves focus, never data.
 *
 * Rules:
 * - Rule: when the last window closes, the keyboard goes back to what opened it, found again by its data attributes if the page was redrawn.
 * - Rule: focus goes to the window itself, not to a button, so Enter cannot confirm something by accident.
 * - Rule: a field the person is already in, inside the window, is never left.
 */

// The window on top: windows are drawn after the page, so the last visible one is the one in front.
const topWindow = (): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')].filter((e) => e.getClientRects().length > 0).pop();

// How to find an element again after the page is redrawn: its tag and data attributes, or its id.
function addressOf(e: Element): string {
  if (e.id) return `#${CSS.escape(e.id)}`;
  const data = [...e.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
  return data ? `${e.tagName.toLowerCase()}${data}` : "";
}

export function installDialogFocus(): void {
  if (typeof MutationObserver === "undefined") return; // the tests run without a browser
  let queued = false;
  let outside: { node: HTMLElement; address: string } | null = null; // the last thing focused that was not in a window
  let open = false;
  document.addEventListener("focusin", (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest('[role="dialog"], .pf-overlay, .wf-modal')) outside = { node: t, address: addressOf(t) };
  });
  const settle = (): void => {
    queued = false;
    const win = topWindow();
    if (!win) {
      if (open && (document.activeElement === document.body || !document.activeElement) && outside) {
        const back = outside.node.isConnected ? outside.node : outside.address ? document.querySelector<HTMLElement>(outside.address) : null;
        back?.focus({ preventScroll: true });
      }
      open = false;
      return;
    }
    open = true;
    if (win.contains(document.activeElement)) return;
    // Only when the keyboard is nowhere, or still on the page behind the window.
    const box = win.matches(".pf-box, .wf-modal-box") ? win : win.querySelector<HTMLElement>(".pf-box, .wf-modal-box") ?? win;
    box.setAttribute("tabindex", "-1");
    box.focus({ preventScroll: true });
  };
  new MutationObserver(() => {
    if (!queued) { queued = true; requestAnimationFrame(settle); }
  }).observe(document.body, { childList: true, subtree: true });
  // The icon picker has a Cancel button and no key of its own.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelector<HTMLElement>("[data-wf-iconcancel]")?.click();
  });
}

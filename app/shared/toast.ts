/**
 * toast.ts
 *
 * What it does: a short message that appears at the bottom of the screen after something is done (DECISIONS 364), such as "Saved." or "3 gifts assigned", and goes by itself after a few seconds. The message also stays at the top of the page, but a person working far down a long list never sees the top, so they were left unsure whether anything happened.
 * Who calls it: app/draw/draw.ts, at the end of every draw, with the page's current message. Depends on: nothing but the page. The decision of whether to show one is pure and tested.
 * Data flow: the page's message in; a toast shown once for each new message. A message that is already on screen is not shown again, and an empty one hides the toast.
 *
 * Rules:
 * - Rule: a toast is read out politely by a screen reader and never takes focus (role="status", aria-live="polite").
 * - Rule: a change that has an exact opposite shows Undo beside the message, for 8 seconds (DECISIONS 404).
 * - Rule: it goes after 5 seconds, can be closed, and a person who asks for less motion gets no movement.
 * - Rule: a refusal (a message that starts with Not done, Cannot or could not) keeps the warning colour and stays 8 seconds, because it needs reading.
 */

let shown = "";
let timer: ReturnType<typeof setTimeout> | undefined;
let undo: { message: string; run: () => void } | null = null;

// Rule (DECISIONS 404): the next showing of this message carries an Undo button. It is shown again even if it was just shown without one.
export function offerUndo(message: string, run: () => void): void { undo = { message, run }; shown = ""; }

// Should this message be shown now? Only a new, non-empty one.
export const wantsToast = (last: string, next: string): boolean => next.trim() !== "" && next !== last;
export const isRefusal = (m: string): boolean => /^(not done|cannot|could not|can't|nothing was|refused)/i.test(m.trim());

export function toastFor(message: string): void {
  try { show(message); } catch { /* a toast is a courtesy: where the page cannot draw one (a test page), nothing happens */ }
}
function show(message: string): void {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc?.body) return;
  if (message.trim() === "") { shown = ""; return; }
  if (!wantsToast(shown, message)) return;
  shown = message;
  let root = doc.getElementById("toast-root");
  if (!root) { root = doc.createElement("div"); root.id = "toast-root"; root.className = "toast-root"; root.setAttribute("role", "status"); root.setAttribute("aria-live", "polite"); doc.body.appendChild(root); }
  const bad = isRefusal(message);
  const t = doc.createElement("div");
  t.className = `toast${bad ? " bad" : ""}`;
  const text = doc.createElement("span"); text.textContent = message;
  const x = doc.createElement("button"); x.type = "button"; x.className = "toast-x"; x.setAttribute("aria-label", "Close this message"); x.textContent = "×";
  x.addEventListener("click", () => t.remove());
  const back = !bad && undo?.message === message ? undo.run : null;
  undo = null; // offered once
  if (back) {
    const b = doc.createElement("button"); b.type = "button"; b.className = "toast-undo"; b.textContent = "Undo";
    b.addEventListener("click", () => { t.remove(); shown = ""; back(); });
    t.append(text, b, x);
  } else t.append(text, x);
  root.replaceChildren(t); // one at a time, so messages never pile up
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => t.remove(), bad || back ? 8000 : 5000);
}

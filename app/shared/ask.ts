/**
 * ask.ts
 *
 * What it does: asks "are you sure" inside the page, in place of the browser's own box (DECISIONS 466, 480). A small window with the question, a button that says what will happen, and Cancel.
 * Who calls it: any click handler that removes something or acts on many records at once. A removal uses `askRemove` or `removeThen`, so every one asks in the same words (DECISIONS 507). Depends on: the page only (a dialog element), and esc.
 * Data flow: the question and the label of the yes button in; a promise of true (yes) or false (Cancel, Escape, or a click outside) out. Nothing is saved.
 *
 * Rules:
 * - Rule: the yes button names the action ("Remove the partner"), never just "OK", so a person knows what the press does.
 * - Rule: Cancel has the focus when the window opens, so a stray Enter never removes anything.
 * - Rule: a browser box freezes the page and loses chosen files, so none is used anywhere in OUTCOMES.
 */

import { esc } from "./pages";

// --- The window's HTML (pure, tested) ---
export const askHtml = (question: string, yes: string, danger = true): string =>
  `<p class="ask-q" id="ask-q">${esc(question)}</p>
   <div class="actions ask-a"><button type="button" value="no" data-ask="no">Cancel</button><button type="button" class="${danger ? "danger" : "primary"}" value="yes" data-ask="yes">${esc(yes)}</button></div>`;

// --- Asking ---
/** Shows the question and waits. Where the page cannot show a window (a test page), the answer is no: nothing is removed unasked. */
export function askSure(question: string, yes: string, danger = true): Promise<boolean> {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc?.body) return Promise.resolve(false);
  return new Promise((resolve) => {
    const box = doc.createElement("dialog");
    box.className = "ask-pop";
    box.setAttribute("aria-labelledby", "ask-q");
    box.innerHTML = askHtml(question, yes, danger);
    let answer = false;
    const done = (): void => { box.remove(); resolve(answer); };
    box.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest?.("[data-ask]") as HTMLElement | null;
      if (b) { answer = b.dataset.ask === "yes"; box.close(); }
      else if (e.target === box) box.close(); // a click on the dimmed page behind is Cancel
    });
    box.addEventListener("close", done);
    doc.body.appendChild(box);
    if (typeof box.showModal !== "function") return done();
    box.showModal();
    (box.querySelector('[data-ask="no"]') as HTMLElement | null)?.focus();
  });
}

// --- The one question for every removal (DECISIONS 507) ---
/**
 * Rule: nothing is removed on a single click. Every Remove button asks this first, in the same words everywhere:
 * what is being removed, what goes with it (when something does), and that it cannot be undone.
 * `what` is the thing in plain words ("this payment term", "Sample Partner"); `detail` is one sentence about what else is lost.
 */
export const removeQuestion = (what: string, detail = ""): string => `Remove ${what}?${detail ? ` ${detail}` : ""} This cannot be undone.`;
export const askRemove = (what: string, detail = "", yes = "Remove"): Promise<boolean> => askSure(removeQuestion(what, detail), yes);
/** Asks, and runs `act` only on yes. For a click handler that would otherwise send the request at once. */
export const removeThen = (what: string, act: () => unknown, detail = "", yes = "Remove"): void => void askRemove(what, detail, yes).then((ok) => { if (ok) act(); });


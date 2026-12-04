/**
 * testing-events.ts
 *
 * What it does: the buttons of the Testing checklist page (DECISIONS 510): marking a check Works, writing down a problem, clearing a mark, choosing what is shown, remembering which groups are folded, and copying the problems as text.
 * Who calls it: loaded by app/main.ts; it registers its own handlers on the page. Depends on: the page's state (testing-page.ts), the server call and the shell's redraw.
 * Data flow: a click -> { action: "qa-mark" | "qa-unmark", id, result, note } -> the saved marks come back and the page is drawn again, staying where the person was.
 */

import { GROUPS } from "../../modules/35-testing/all-checks";
import { problemsText } from "../../modules/35-testing/checks";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { shell } from "../shell";
import { state } from "../state";
import { testingUi, type Show } from "./testing-page";

// Sends one mark, then draws the page with what the server said.
async function send(body: Record<string, unknown>): Promise<void> {
  await outcomeChange(body);
  testingUi.error = lastError();
  if (testingUi.error === "") { testingUi.noting = ""; state.message = ""; } // the page itself shows the new state, so no message is needed above it
  shell.draw();
}

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-qa]") as HTMLElement | null;
  if (!b) return;
  const what = b.dataset.qa, id = b.dataset.id ?? "";
  testingUi.error = "";
  if (what === "show") { testingUi.show = (b.dataset.show ?? "left") as Show; testingUi.noting = ""; return shell.draw(); }
  if (what === "works") return void send({ action: "qa-mark", id, result: "works" });
  if (what === "unmark") return void send({ action: "qa-unmark", id });
  if (what === "note") { testingUi.noting = id; shell.draw(); (document.querySelector(`#qa-${CSS.escape(id)} textarea`) as HTMLElement | null)?.focus(); return; }
  if (what === "cancel") { testingUi.noting = ""; return shell.draw(); }
  if (what === "copy") void navigator.clipboard?.writeText(problemsText(GROUPS, state.qaMarks)).then(() => { state.message = "The problems were copied. Paste them into a message."; shell.draw(); }).catch(() => { testingUi.error = "Could not copy. Select the text of each problem instead."; shell.draw(); });
});

document.addEventListener("submit", (e) => {
  const form = (e.target as HTMLElement).closest?.('form[data-qa-form="problem"]') as HTMLFormElement | null;
  if (!form) return;
  e.preventDefault();
  void send({ action: "qa-mark", id: form.dataset.id ?? "", result: "problem", note: String(new FormData(form).get("note") ?? "").trim() });
});

// A group a person folded stays folded when the page is drawn again.
document.addEventListener("toggle", (e) => {
  const d = e.target as HTMLDetailsElement;
  const id = d?.dataset?.qaGroup;
  if (!id) return;
  testingUi.closed = d.open ? testingUi.closed.filter((x) => x !== id) : [...new Set([...testingUi.closed, id])];
}, true);

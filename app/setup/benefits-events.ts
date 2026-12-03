/**
 * benefits-events.ts
 *
 * What it does: the one button of the Benefits page that is not a field: Accept the suggested types (DECISIONS 456). It takes every type suggested from an item's name in one go.
 * Who calls it: loaded by app/main.ts. Depends on: the shell's outcomeChange (app/shell.ts).
 * Data flow: the button carries the suggestions it was drawn with; a click sends them as item-kinds-accept and the page is drawn again from the answer.
 */

import { shell } from "../shell";

document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-kinds-accept]") as HTMLElement | null;
  if (!b) return;
  let kinds: unknown = {};
  try { kinds = JSON.parse(b.dataset["kindsAccept"] ?? "{}"); } catch { return; }
  void shell.outcomeChange({ action: "item-kinds-accept", kinds });
});

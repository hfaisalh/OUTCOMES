/**
 * save-as-new.ts
 *
 * What it does: shows what a save answered in a window's message box. When the answer is the "Possible match" question
 * (DECISIONS 461), a "Save as new" button is put beside it, so the person answers in one click and nothing typed is lost.
 * Who calls it: the windows that save a partner, a project or a funder. Depends on: modules/33-look-alike (the words the question starts with).
 * Data flow: the message from the server -> the box's text, and the button when it is the question -> a click sends the same save again, marked as a different record.
 *
 * UX: the box is the window's own alert (role="alert"), so the question is read out. The button is a real button, reached by Tab.
 */

import { isPossibleMatch } from "../../modules/33-look-alike/look-alike";

/** Put `message` in `box`. If it is the possible-match question, add the button that runs `saveAsNew` (once). */
export function showSaveAnswer(box: HTMLElement | null, message: string, saveAsNew: () => void): void {
  if (!box) return;
  box.textContent = message;
  if (!isPossibleMatch(message)) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "save-as-new";
  button.textContent = "Save as new";
  button.title = "It is a different one: save it under this name";
  button.addEventListener("click", saveAsNew, { once: true });
  box.append(" ", button);
}

/**
 * funder-ui.ts
 *
 * What it does: the screen state of a funder's own screen (DECISIONS 417): the message after an answer, the error to show, which decline form is open, and whether the add-a-person form is open.
 * Who calls it: the funder screen files and funder-events.ts. Depends on: nothing. Lives only in the browser.
 */

export const funderUi = { message: "", error: "", declining: "", adding: false, resetFor: "" };

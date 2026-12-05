/**
 * source-ui.ts
 *
 * What it does: the screen state of Source orders (DECISIONS 531): which window is open (an order, or a new order), the order shown, and the last refusal to show inside the window or under the Sources form.
 * Who calls it: the Source order tabs, the window and source-events.ts. Depends on: nothing.
 * Data flow: the events change it; the tabs and the window read it when drawn. It lives only in the browser and is never saved.
 */

export interface SourceUi {
  open: "" | "order" | "new"; // the window open, "" for none
  id: string; // the order open
  error: string; // shown inside the open window, or under the form of the Sources tab
  renaming: string; // the Source whose name is being changed on the Sources tab, "" for none
}

export const sourceUi: SourceUi = { open: "", id: "", error: "", renaming: "" };

/**
 * templates-ui.ts
 *
 * What it does: what the Templates page keeps on screen while a person works (DECISIONS 350): which template is open, the words being typed (not saved yet), the preview's width, view and conditions, and the last note or error. Nothing here is saved until the person presses Save.
 * Who calls it: the page (templates-page.ts), its parts and its events. Depends on: the Template type and the catalogue's sample conditions. Pure: no screen, no server.
 * Data flow: opening a template copies it into the draft; typing changes the draft; Save sends the draft to the server; the saved list comes back in the server's answer.
 *
 * Rules:
 * - Rule: the draft is kept in memory so the page can be drawn again (after any other change) without losing what was typed.
 * - Rule: the preview's conditions start all off, so the first thing seen is the plain report, and each is switched by the person to see its section.
 */

import { sampleFlags } from "../../modules/22-templates/fields";
import type { Template } from "../../modules/22-templates/templates";

export type Width = "desktop" | "mobile";
export type Mode = "email" | "text";
export interface TemplatesUi {
  sel: string; // the open template's ID, "new" for one not saved yet, "" for none
  name: string; kind: string; subject: string; html: string; // the draft
  width: Width; mode: Mode;
  flags: Record<string, boolean>; // which conditions the preview treats as true
  note: string; warnings: string[]; error: string;
  confirmRemove: boolean; // the Remove button was pressed once and asks again
}

export const noTemplatesUi = (): TemplatesUi => ({ sel: "", name: "", kind: "report", subject: "", html: "", width: "desktop", mode: "email", flags: sampleFlags(), note: "", warnings: [], error: "", confirmRemove: false });

// Open a saved template (or a blank one) into the draft.
export function openTemplate(ui: TemplatesUi, t: Template | undefined): void {
  Object.assign(ui, t ? { sel: t.id, name: t.name, kind: t.kind, subject: t.subject, html: t.html } : { sel: "new", name: "", kind: "report", subject: "", html: "" }, { note: "", warnings: [], error: "", confirmRemove: false });
}

// Is the draft different from what is saved? Used to say "Not saved yet".
export const isDirty = (ui: TemplatesUi, t: Template | undefined): boolean => (t ? t.name !== ui.name || t.kind !== ui.kind || t.subject !== ui.subject || t.html !== ui.html : ui.sel === "new" && (ui.name !== "" || ui.subject !== "" || ui.html !== ""));

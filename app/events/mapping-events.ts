/**
 * mapping-events.ts
 *
 * What it does: hands the events inside the Other sources page to its controller (DECISIONS 93). The click listener comes first so a tap on a chip is not taken for anything else.
 * Who calls it: app/main.ts, once (installMappingEvents).
 * Depends on: app/draw/mapping.ts.
 */

import { mapping } from "../draw/mapping";

export function installMappingEvents(): void {
  document.addEventListener("click", (e) => { mapping.onClick(e); });
  document.addEventListener("change", (e) => { mapping.onChange(e); });
  document.addEventListener("dragstart", (e) => mapping.onDragStart(e as DragEvent));
  document.addEventListener("dragover", (e) => { mapping.onDragOver(e as DragEvent); });
  document.addEventListener("dragleave", (e) => mapping.onDragLeave(e as DragEvent));
  document.addEventListener("drop", (e) => { mapping.onDrop(e as DragEvent); });
}

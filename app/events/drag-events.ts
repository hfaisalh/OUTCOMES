/**
 * drag-events.ts
 *
 * What it does: drag and drop: an item chip onto a category or Unsorted, and a waiting gift onto a place (DECISIONS 66). Dragging gives the same result as tapping.
 * Who calls it: app/main.ts, once (installDragEvents).
 * Depends on: app/session/live.ts (sortItem), app/outcomes/outcome-change.ts and app/state.ts.
 */

import { state } from "../state";
import { sortItem } from "../session/live";
import { outcomeChange } from "../outcomes/outcome-change";
import { draw } from "../draw/draw";

export function installDragEvents(): void {
  // Drag and drop: drag an item chip onto a category or onto Unsorted.
  document.addEventListener("dragstart", (e) => {
    const c = (e.target as HTMLElement).closest("[data-item]") as HTMLElement | null;
    if (c && e.dataTransfer) {
      e.dataTransfer.setData("text/plain", c.dataset.item as string);
      e.dataTransfer.effectAllowed = "move";
    }
  });
  document.addEventListener("dragover", (e) => {
    const z = (e.target as HTMLElement).closest("[data-drop]") as HTMLElement | null;
    if (z) {
      e.preventDefault();
      z.classList.add("over");
    }
  });
  document.addEventListener("dragleave", (e) => ((e.target as HTMLElement).closest?.("[data-drop]") as HTMLElement | null)?.classList.remove("over"));
  document.addEventListener("drop", (e) => {
    const z = (e.target as HTMLElement).closest("[data-drop]") as HTMLElement | null;
    const id = e.dataTransfer?.getData("text/plain") ?? "";
    if (!z || id === "") return;
    e.preventDefault();
    sortItem(id, z.dataset.drop as string);
    state.selectedItem = "";
    draw();
  });

  // Drag a waiting gift onto a place (DECISIONS 66). The same change as choosing the place from the gift's list.
  document.addEventListener("dragstart", (e) => {
    const gift = (e.target as HTMLElement).closest("[data-drag-key]") as HTMLElement | null;
    if (gift && e.dataTransfer) {
      e.dataTransfer.setData("text/plain", gift.dataset.dragKey as string);
      e.dataTransfer.effectAllowed = "move";
    }
  });
  document.addEventListener("dragover", (e) => {
    if ((e.target as HTMLElement).closest("[data-drop-node],[data-drop-partner]")) e.preventDefault();
  });
  document.addEventListener("drop", (e) => {
    const partner = (e.target as HTMLElement).closest("[data-drop-partner]") as HTMLElement | null;
    const gift = e.dataTransfer?.getData("text/plain") ?? "";
    if (partner && gift !== "") {
      e.preventDefault();
      return void outcomeChange({ action: "allocate-in-partner", commitmentKey: gift, projectId: partner.dataset.dropPartner });
    }
    const place = (e.target as HTMLElement).closest("[data-drop-node]") as HTMLElement | null;
    const key = e.dataTransfer?.getData("text/plain") ?? "";
    if (place && key !== "") {
      e.preventDefault();
      void outcomeChange({ action: "allocate-in-node", commitmentKey: key, nodeId: place.dataset.dropNode });
    }
  });
}

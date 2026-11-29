/**
 * communications-download.ts
 *
 * What it does: hands a file made by the outbox to the browser to save (DECISIONS 352). The file is made in memory, saved, and forgotten.
 * Who calls it: communications-reply.ts (after the server or the demo made the file). Depends on: the browser's Blob and link. Does nothing where there is no page (the tests).
 * Data flow: the file's text, name and type in; a save in the browser out.
 *
 * Rule: nothing is sent anywhere. The file is written from what the screen already holds and goes to the person's own computer.
 */

import type { Exported } from "../../modules/23-outbox/file";

export function saveFile(file: Pick<Exported, "content" | "filename" | "mime">): void {
  if (typeof document === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return;
  const url = URL.createObjectURL(new Blob([file.content], { type: file.mime }));
  const a = document.createElement("a");
  a.href = url; a.download = file.filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

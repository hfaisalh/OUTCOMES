/**
 * project-form-events.ts
 *
 * What it does: the small behaviours of the project window's Benefits and Partners sections (DECISIONS 487): find a benefit by typing, count the ticked ones,
 * and drag a partner's row to change the order work is handed out in.
 * Who calls it: app/main.ts, once. Depends on: the page only. The form's markup is in app/projects/project-form.ts.
 * Data flow: nothing is saved here. Save reads the ticks and the order of the rows from the form, as it did when only the arrows moved a row.
 *
 * Rules:
 * - Rule: dragging is an extra. The arrows stay, for a keyboard and for a phone, where a row cannot be dragged.
 * - Rule: a row can only be dropped among the other partner rows of the same form.
 */

export function installProjectFormEvents(): void {
  // --- Benefits: find and count ---
  document.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement | null;
    if (t?.id !== "pr-item-find") return;
    const want = t.value.trim().toLowerCase();
    document.querySelectorAll<HTMLElement>("#pr-items .tick").forEach((l) => { l.hidden = want !== "" && !(l.textContent ?? "").toLowerCase().includes(want); });
  });
  document.addEventListener("change", (e) => {
    if (!(e.target as HTMLElement | null)?.classList?.contains("pr-item")) return;
    const n = document.querySelectorAll("#pr-items .pr-item:checked").length, out = document.getElementById("pr-item-count");
    if (out) out.textContent = n ? `${n} ticked` : "None ticked: offers any";
  });

  // --- Partners: drag a row to its new place ---
  let dragged: HTMLElement | null = null;
  const rowOf = (t: EventTarget | null): HTMLElement | null => (t as HTMLElement | null)?.closest?.("#pr-vendors .pf-vendor") as HTMLElement | null;
  document.addEventListener("dragstart", (e) => {
    const row = rowOf(e.target);
    if (!row) return;
    dragged = row;
    row.classList.add("dragging");
    e.dataTransfer?.setData("text/plain", "partner"); // some browsers start no drag without data
    if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
  });
  document.addEventListener("dragover", (e) => {
    const over = rowOf(e.target);
    if (!dragged || !over || over === dragged || over.parentElement !== dragged.parentElement) return;
    e.preventDefault();
    // Above the middle of a row goes before it, below goes after.
    const r = over.getBoundingClientRect();
    if (e.clientY < r.top + r.height / 2) over.before(dragged); else over.after(dragged);
  });
  document.addEventListener("drop", (e) => { if (dragged) e.preventDefault(); });
  document.addEventListener("dragend", () => { dragged?.classList.remove("dragging"); dragged = null; });
}

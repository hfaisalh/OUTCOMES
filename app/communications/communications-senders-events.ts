/**
 * communications-senders-events.ts
 *
 * What it does: what happens on the "Who messages come from" card (DECISIONS 356): typing in a row, adding and removing a sender or a rule, and saving the whole list.
 * Who calls it: loaded by app/draw/page-body.ts. Depends on: the shell's calls (app/shell.ts), the screen state (app/state.ts) and communications-senders.ts.
 * Data flow: typing changes the draft in the screen's memory without a redraw (so the cursor stays); adding or removing redraws; Save sends the draft to the server (or the demo) and the page is drawn again from the saved answer.
 *
 * Rules:
 * - Rule: a refusal (a bad address, a rule with no sender) is shown in words under the title and the draft is kept, so nothing typed is lost.
 * - Rule: removing a sender removes the rules that used it from the draft, and says so, so a rule never points at nothing.
 */

import { shell } from "../shell";
import { state } from "../state";
import { draftOf } from "./communications-senders";

const ui = (): typeof state.obxUi => state.obxUi;
const draft = (): NonNullable<typeof state.obxUi.senders> => (ui().senders = structuredClone(draftOf(state.outbox, ui().senders)));

document.addEventListener("click", async (e) => {
  const t = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-snd-act]");
  if (!t) return;
  const act = t.dataset["sndAct"], n = Number(t.dataset["n"] ?? -1);
  const d = draft();
  if (act === "add-sender") d.senders.push({ id: `snd-${Math.max(0, ...d.senders.map((x) => Number(x.id.replace(/\D/g, "")) || 0)) + 1}`, label: "", name: "", address: "", confirmed: false });
  else if (act === "add-rule") d.rules.push({ id: "", kinds: [], benefit: "", to: "{{donor_email}}", from: d.senders[0]?.id ?? "", fromName: "", replyTo: "" });
  else if (act === "del-rule") d.rules.splice(n, 1);
  else if (act === "del-sender") {
    const gone = d.senders.splice(n, 1)[0];
    const before = d.rules.length;
    if (gone) d.rules = d.rules.filter((r) => r.from !== gone.id && r.replyTo !== gone.id);
    if (d.rules.length < before) ui().note = `${before - d.rules.length} rule${before - d.rules.length === 1 ? "" : "s"} that used ${gone?.label || "that sender"} ${before - d.rules.length === 1 ? "was" : "were"} removed with it. Save to keep this.`;
  } else if (act === "save") {
    ui().error = ""; ui().note = ""; ui().skipped = []; ui().unknown = []; ui().problems = [];
    await shell.outcomeChange({ action: "obx-senders", senders: d.senders, rules: d.rules });
    const err = shell.lastError();
    if (err !== "") ui().error = err; else delete ui().senders; // saved: show the saved list again
  }
  shell.draw();
});

// Typing only updates the draft. A sender's label shows in the rules' lists the next time a row is added or removed.
document.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement | HTMLSelectElement | null;
  const key = t?.dataset?.["snd"];
  if (!t || !key) return;
  const [kind, i, field] = key.split(":") as [string, string, string];
  const d = draft(), n = Number(i);
  if (kind === "s") {
    const s = d.senders[n]; if (!s) return;
    if (field === "confirmed") s.confirmed = (t as HTMLInputElement).checked;
    else if (field === "label" || field === "name" || field === "address") s[field] = t.value.trim();
  } else {
    const r = d.rules[n]; if (!r) return;
    if (field === "kind") r.kinds = t.value === "" ? [] : [t.value];
    else if (field === "benefit" || field === "from" || field === "fromName" || field === "replyTo" || field === "to") r[field] = t.value.trim();
  }
});

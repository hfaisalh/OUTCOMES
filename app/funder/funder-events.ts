/**
 * funder-events.ts
 *
 * What it does: the buttons of a funder's screen (DECISIONS 417): Approve and Decline, and its administrator managing its people. Each sends one request and draws the fresh slice the server answers with.
 * Who calls it: app/main.ts, once (installFunderEvents). Depends on: the funder API, app/state.ts, the draw and the funder screen state.
 * Data flow: a click -> fnd-* or fnu-* -> the server checks the person's level -> the fresh slice and a message -> the screen drawn again.
 */

import { funderAnswer } from "../shared/api";
import { draw } from "../draw/draw";
import { state } from "../state";
import { funderUi } from "./funder-ui";
import { askSure } from "../shared/ask";

const field = (id: string): string => ((document.getElementById(id) as HTMLInputElement | null)?.value ?? "").trim();

async function send(body: Record<string, unknown>): Promise<void> {
  try {
    const { message, ...rest } = await funderAnswer(body);
    state.funderScreen = rest;
    funderUi.message = message ?? ""; funderUi.error = ""; funderUi.declining = ""; funderUi.adding = false; funderUi.resetFor = "";
  } catch (e) {
    funderUi.error = e instanceof Error ? e.message : "That did not work.";
  }
  draw();
}

export function installFunderEvents(): void {
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest?.("[data-action^='fnd-'],[data-action^='fnu-']") as HTMLElement | null;
    if (!el || state.gate !== "funder") return;
    const a = el.dataset.action ?? "", id = el.dataset.id ?? "", email = el.dataset.email ?? "";
    funderUi.error = "";
    if (a === "fnd-approve") return void send({ action: "fnd-approve", id });
    if (a === "fnd-decline-open") { funderUi.declining = id; return draw(); }
    if (a === "fnd-decline-cancel") { funderUi.declining = ""; return draw(); }
    if (a === "fnd-decline") return void send({ action: "fnd-decline", id, note: field("fnd-note") });
    if (a === "fnu-add-open") { funderUi.adding = true; return draw(); }
    if (a === "fnu-add-cancel") { funderUi.adding = false; return draw(); }
    if (a === "fnu-add") return void send({ action: "fnu-add", name: field("fnu-name"), email: field("fnu-email"), access: field("fnu-access"), password: field("fnu-pass") });
    if (a === "fnu-active") return void send({ action: "fnu-active", email, active: el.dataset.on !== "1" });
    if (a === "fnu-reset-open") { funderUi.resetFor = email; return draw(); }
    if (a === "fnu-reset-cancel") { funderUi.resetFor = ""; return draw(); }
    if (a === "fnu-reset") return void send({ action: "fnu-reset", email, password: field("fnu-temp") });
    if (a === "fnu-remove") return void askSure(`Remove ${email}? They will no longer be able to sign in.`, "Remove this person").then((yes) => { if (yes) void send({ action: "fnu-remove", email }); });
  });
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement;
    const email = t.dataset?.fnuAccess;
    if (email !== undefined && state.gate === "funder") void send({ action: "fnu-access", email, access: t.value });
  });
}

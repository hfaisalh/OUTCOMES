/**
 * partner-people-session.ts
 *
 * What it does: the buttons of the "Your people" card on a partner's screen (DECISIONS 421): its administrator adds people, changes a role, pauses or resumes, sets a temporary password, removes. Each sends one pnu-* request and draws the fresh slice the server answers with.
 * Who calls it: loaded by app/portal/partner-home.ts (its listeners start when the page has a document). Depends on: the partner API, app/state.ts and the draw.
 * Data flow: a click -> pnu-* -> the server checks the person is the partner's administrator -> the fresh slice and a message -> the screen drawn again.
 */

import type { PartnerSlice } from "../../modules/13-partner-portal/scope";
import { partnerAnswer } from "../shared/api";
import { state } from "../state";
import { partnerUi } from "./partner-state";
import { askSure } from "../shared/ask";

export const pnuUi = { adding: false, resetFor: "" };
const field = (id: string): string => ((document.getElementById(id) as HTMLInputElement | null)?.value ?? "").trim();
let redraw: () => void = () => undefined;
export const setPeopleRedraw = (f: () => void): void => { redraw = f; };

async function send(body: Record<string, unknown>): Promise<void> {
  try {
    const { message, ...slice } = await partnerAnswer(body);
    state.partnerSlice = slice as PartnerSlice;
    partnerUi.message = message ?? ""; partnerUi.error = ""; pnuUi.adding = false; pnuUi.resetFor = "";
  } catch (e) {
    partnerUi.error = e instanceof Error ? e.message : "That did not work.";
  }
  redraw();
}

// Rule: the listeners are added only where there is a page, so the files that import this one can be tested without a browser.
const page = (globalThis as { document?: Document }).document;
page?.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest?.("[data-action^='pnu-']") as HTMLElement | null;
  if (!el || state.gate !== "partner") return;
  const a = el.dataset.action ?? "", email = el.dataset.email ?? "";
  if (a === "pnu-add-open") { pnuUi.adding = true; return redraw(); }
  if (a === "pnu-add-cancel") { pnuUi.adding = false; return redraw(); }
  if (a === "pnu-add") return void send({ action: "pnu-add", name: field("pnu-name"), email: field("pnu-email"), access: field("pnu-access"), password: field("pnu-pass") });
  if (a === "pnu-active") return void send({ action: "pnu-active", email, active: el.dataset.on !== "1" });
  if (a === "pnu-reset-open") { pnuUi.resetFor = email; return redraw(); }
  if (a === "pnu-reset-cancel") { pnuUi.resetFor = ""; return redraw(); }
  if (a === "pnu-reset") return void send({ action: "pnu-reset", email, password: field("pnu-temp") });
  if (a === "pnu-remove") return void askSure(`Delete ${email}? They will no longer be able to sign in.`, "Delete this person").then((yes) => { if (yes) void send({ action: "pnu-remove", email }); });
});
page?.addEventListener("change", (e) => {
  const t = e.target as HTMLSelectElement;
  const email = t.dataset?.pnuAccess;
  if (email !== undefined && state.gate === "partner") void send({ action: "pnu-access", email, access: t.value });
});

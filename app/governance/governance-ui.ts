/**
 * governance-ui.ts
 *
 * What it does: takes the server's answer about Governance into the screen state (DECISIONS 515), and runs the same rules in the browser for the demo.
 * Who calls it: app/outcomes/live-reply.ts and demo-change.ts. Depends on: the shared state, governance-state.ts and modules/36-governance.
 * Data flow: the server's governance records and note in -> state.governance and govUi -> the pages are drawn from both.
 */

import { applyGovernanceAction } from "../../modules/36-governance/actions";
import { emptyGovernance, type Governance } from "../../modules/36-governance/types";
import { setLastError } from "../outcomes/outcome-change";
import { state } from "../state";
import { govUi, type WinKind } from "./governance-state";

// Which window a thing just made opens in, from its id.
const kindOfId = (id: string): WinKind => (id.startsWith("dd") ? "file" : id.startsWith("mou") ? "mou" : id.startsWith("man") ? "mandate" : id.startsWith("call") ? "call" : "");

export function applyGovernanceReply(g: Governance, note?: { message: string; openId?: string }): void {
  state.governance = g;
  if (!note) return;
  govUi.note = note.message; govUi.error = "";
  if (note.openId) govUi.win = { kind: kindOfId(note.openId), id: note.openId };
}

// The demo (no server): the same rules, run here. Returns true when the request was a Governance one.
export function governanceDemo(body: Record<string, unknown>): boolean {
  if (typeof body["action"] !== "string" || !body["action"].startsWith("gov-")) return false;
  const r = applyGovernanceAction(state.governance ?? emptyGovernance(), body, "You", new Date().toISOString());
  const refused = !r ? "That request is not understood." : "error" in r ? r.error : "";
  if (refused !== "" || !r || "error" in r) { state.message = refused; setLastError(refused); return true; }
  applyGovernanceReply(r.value, { message: r.message, ...(r.openId ? { openId: r.openId } : {}) });
  return true;
}

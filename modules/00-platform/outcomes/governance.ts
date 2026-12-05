/**
 * governance.ts
 *
 * What it does: the server side of Governance (gov-*, DECISIONS 515): the standing profile and its assessment, the protocol, the due diligence library, board mandates and calls for proposal. Every rule is in modules/36-governance; this file checks the switch, applies the request, saves and logs.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts, which has already checked that the person may edit (or delete in) the Governance area. Depends on: context.ts and modules/36-governance/actions.ts.
 * Data flow: the request and the saved governance records in; the records saved with the setup and sent back, with a line for the screen and the id of anything just made.
 *
 * Rules:
 * - Rule (DECISIONS 332): while the feature "Governance" is off the server refuses every request here.
 * - Rule: gov-sample-load and gov-sample-clear work in a sandbox only, and never over records a person has started.
 * - Rule: who signs is the signed-in person, by the name on their account. A request cannot sign for someone else.
 * - Rule: a signature, a decision on a file, a confirmation of the profile, and issuing or closing a call are written to the change log, with who and when and no personal detail of a trustee.
 */

import { featureOn } from "../../20-platform/features.js";
import { applyGovernanceAction } from "../../36-governance/actions.js";
import { isEmptyGovernance, isSampleGovernance, sampleGovernance } from "../../36-governance/sample.js";
import { emptyGovernance } from "../../36-governance/types.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// The changes worth a line in the change log: decisions, not keystrokes.
const LOGGED = new Set(["gov-profile-confirm", "gov-protocol-save", "gov-file-decide", "gov-mandate-send", "gov-mandate-sign", "gov-mandate-decline", "gov-mandate-reopen", "gov-mandate-remove", "gov-call-issue", "gov-call-close", "gov-call-remove"]);

export async function governanceAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, at, a, fail, save, reply } = c;
  if (!featureOn(config.features, "governance")) return fail("Governance is not switched on for this organisation.");
  // Rule (DECISIONS 515): a sandbox can load an invented set of Governance records to try, only where none were started, and take it away again while the profile is still the sample one.
  if (b["action"] === "gov-sample-load" || b["action"] === "gov-sample-clear") {
    if (config.orgKind !== "test") return fail("Sample records can only be loaded in a sandbox.");
    const load = b["action"] === "gov-sample-load";
    if (load && !isEmptyGovernance(config.governance)) return fail("Governance has already been started here, so the sample is not loaded over it.");
    if (!load && !isSampleGovernance(config.governance)) return fail("The profile is no longer the sample one, so nothing is removed.");
    const sp = c.S.projects.find((p) => (p.reference ?? "").startsWith("SAMPLE-")) ?? c.S.projects[0], sf = c.S.proposals.funders[0];
    const next = load ? sampleGovernance(at, sp && { id: sp.id, name: sp.name }, sf && { id: sf.id, name: sf.name }, a.claims.name) : emptyGovernance();
    await save({ ...config, governance: next });
    config.governance = next;
    return reply({ governance: next, governanceNote: { message: load ? "Sample records loaded: a confirmed profile, a protocol with you as a signatory, two mandates, a draft call and two due diligence files." : "The sample Governance records were removed." } });
  }
  const r = applyGovernanceAction(config.governance ?? emptyGovernance(), b, a.claims.name, at);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  await save({ ...config, governance: r.value });
  config.governance = r.value;
  const action = String(b["action"]);
  if (LOGGED.has(action)) { try { await d.store.addChanges(org, [{ at, by: a.claims.name, action, section: "governance", key: typeof b["id"] === "string" ? b["id"] : "", change: "added", record: { note: r.message } }]); } catch (e) { console.error("change log not written", e); } }
  return reply({ governance: r.value, governanceNote: { message: r.message, ...(r.openId ? { openId: r.openId } : {}) } });
}

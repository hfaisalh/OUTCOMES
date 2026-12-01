/**
 * communications-demo.ts
 *
 * What it does: an outbox request in the demo (not signed in): the same pure function the server runs (modules/23-outbox/request.ts), applied to the shell state in the browser. Nothing is saved anywhere, so the demo can be tried freely, and a download is made on the person's own computer (DECISIONS 352).
 * Who calls it: app/outcomes/demo-change.ts, at the start of every demo change. Depends on: the pure rules in modules/23-outbox, app/state.ts and communications-reply.ts.
 * Data flow: the request in; the shell state's outbox (and Progress, when a Report step was recorded) changed, or the error kept for the page to show.
 */

import { payRulesOf } from "../../modules/04b-commitments/pay-rules";
import { batchSizeOf } from "../../modules/08-assignment/batches";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { featureOn } from "../../modules/20-platform/features";
import { reportFieldsOf } from "../../modules/22-templates/report-fields";
import { applyOutboxRequest } from "../../modules/23-outbox/request";
import { randomToken } from "../../modules/23-outbox/token";
import { setLastError } from "../outcomes/outcome-change";
import { state } from "../state";
import { applyOutboxReply } from "./communications-reply";

// Returns true when the request was an outbox request, so the caller stops there.
export function outboxDemo(body: Record<string, unknown>): boolean {
  if (typeof body["action"] !== "string" || !body["action"].startsWith("obx-")) return false;
  const refuse = (text: string): boolean => { state.message = text; state.obxUi.error = text; setLastError(text); return true; };
  if (!featureOn(state.features, "outbox")) return refuse("The communications outbox is not switched on for this organisation.");
  const at = new Date().toISOString();
  const r = applyOutboxRequest({
    box: state.outbox, everyGift: payRulesOf(state.payRules).stallGifts, library: state.templates.records, graceDays: state.graceDays, renewalDays: state.renewalDays, orgName: "Your organisation", newToken: randomToken,
    extras: reportFieldsOf(state.outcomeTypes, state.kindFeatures as SavedFeatures),
    gather: {
      today: at.slice(0, 10), workOrders: state.workOrders, assignments: state.assignments.records, allocations: state.allocations.records, progress: state.progress.records, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes,
      behind: state.behind, partners: state.projects, giftProjects: state.giftProjects, beneficiaries: state.beneficiaries.records, enrolments: state.enrolments.records, itemUnits: state.itemUnits, batchSize: (id) => batchSizeOf(state.projects.find((x) => x.id === id)),
    },
  }, body, "You", at);
  if (!r) return refuse("That request is not understood.");
  if ("error" in r) return refuse(r.error);
  if (r.progress) state.progress = { records: r.progress };
  applyOutboxReply(r.box, r.note, r.file);
  return true;
}

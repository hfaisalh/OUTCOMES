/**
 * proposals-demo.ts
 *
 * What it does: Proposals in the demo (not signed in, DECISIONS 414): the same pure rules the server runs, applied to the shell state in the browser, including releasing work orders through the import's own routing.
 * Who calls it: app/outcomes/demo-change.ts, before any other demo change. Depends on: modules/29-proposals, the import's planWorkOrders, app/state.ts and the setup.
 * Data flow: the request in; the proposals and any new work orders put into the state; true when it was a proposals request.
 */

import { frameworkByItem } from "../../modules/02-project-rules/categories";
import { planWorkOrders } from "../../modules/01c-crm-connector/work-orders";
import { applyProposalAction, isProposalAction } from "../../modules/29-proposals/actions";
import { withExtras } from "../../modules/29-proposals/release";
import { setupNow } from "../session/live";
import { state } from "../state";

export function proposalsDemo(body: Record<string, unknown>): boolean {
  if (!isProposalAction(body["action"]) || body["action"] === "prq-answer") return false;
  const r = applyProposalAction(state.proposals, body, { side: "org", name: "Demo user", canApprove: true }, new Date().toISOString(), (id) => state.projects.find((p) => p.id === id)?.name ?? id);
  if (!r || "error" in r) { state.message = r ? r.error : "That request is not understood."; throw new Error(state.message); }
  state.proposals = r.value;
  state.proposalReleased = 0;
  // Released lines become work orders, routed as an import routes them.
  for (const rel of r.releases) {
    const plan = planWorkOrders(rel.lines, state.workOrders, { categoryByItem: state.itemCategories, frameworkByItem: frameworkByItem(setupNow()), usesFrameworks: true });
    const made = withExtras(plan.created, rel.extras);
    state.workOrders = [...state.workOrders, ...made];
    state.proposalReleased += made.length;
  }
  state.message = r.message;
  return true;
}

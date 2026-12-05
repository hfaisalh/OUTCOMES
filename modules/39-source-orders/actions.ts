/**
 * actions.ts
 *
 * What it does: every request the Source order screens make (so-*), applied by one pure function so the server and the tests behave the same (DECISIONS 531).
 * Who calls it: the server (modules/00-platform/outcomes/source-orders.ts) and the tests. Depends on: the rules in this folder. Pure: no database, no screen.
 * Data flow: the saved Source orders, the request, who asks and what the server knows about projects in; the new Source orders, a message, and (on approval) the lines to make into work orders out.
 *
 * Rules:
 * - Rule: approving is a manager's. Everything else is an ordinary edit.
 * - Rule: an order is refused for a project that gifts or a funder already pay for, when it is raised, moved to another project, and again when it is approved.
 */

import { addLine, approveOrder, copyOrder, createOrder, dropLine, editOrder, orderOf, removeDraft } from "./orders.js";
import { releaseOrder, type SourceRelease } from "./release.js";
import { addSource, renameSource, retireSource } from "./sources.js";
import type { SourceOrders } from "./types.js";

export interface SourceWho { name: string; canApprove: boolean }
// What the server knows and the rules need: the projects, why one may not take a Source order ("" when it may), the name its work orders carry, and the organisation's currency.
export interface SourceFacts { projectIds: Set<string>; refusal: (projectId: string) => string; projectName: (projectId: string) => string; currency: string }
export type SourceResult = { value: SourceOrders; message: string; release?: SourceRelease; id?: string } | { error: string };
export const isSourceAction = (a: unknown): boolean => typeof a === "string" && a.startsWith("so-");

const s = (b: Record<string, unknown>, k: string): string => (typeof b[k] === "string" ? (b[k] as string) : "");

export function applySourceAction(so: SourceOrders, b: Record<string, unknown>, who: SourceWho, at: string, facts: SourceFacts): SourceResult | null {
  const action = s(b, "action"), id = s(b, "id");
  if (!action.startsWith("so-")) return null;
  const plain = (r: { value: SourceOrders } | { error: string }, message: string): SourceResult => ("error" in r ? r : { value: r.value, message });
  switch (action) {
    case "so-source-add": { const r = addSource(so, b["name"]); return "error" in r ? r : { value: r.value.orders, message: "Source added.", id: r.value.id }; }
    case "so-source-rename": return plain(renameSource(so, s(b, "sourceId"), b["name"]), "Source saved.");
    case "so-source-retire": return plain(retireSource(so, s(b, "sourceId"), b["retired"] !== false), b["retired"] === false ? "Source brought back." : "Source retired. Orders that used it keep its name.");
    case "so-create": {
      const no = facts.refusal(s(b, "projectId"));
      if (facts.projectIds.has(s(b, "projectId")) && no !== "") return { error: no };
      const r = createOrder(so, b, facts.projectIds, facts.currency, who.name, at);
      return "error" in r ? r : { value: r.value.orders, message: `Source order ${r.value.id} made. Add its items, then approve it.`, id: r.value.id };
    }
    case "so-edit": {
      const no = facts.refusal(s(b, "projectId"));
      if (facts.projectIds.has(s(b, "projectId")) && no !== "") return { error: no };
      return plain(editOrder(so, id, b, facts.projectIds), "Saved.");
    }
    case "so-line-add": return plain(addLine(so, id, b), "Item added.");
    case "so-line-drop": return plain(dropLine(so, id, s(b, "lineId")), "Item taken off.");
    case "so-approve": {
      if (!who.canApprove) return { error: "Only a manager can approve a Source order." };
      const o = orderOf(so, id);
      if (o && o.status === "draft") { const no = facts.refusal(o.projectId); if (no !== "") return { error: no }; if (!facts.projectIds.has(o.projectId)) return { error: "The project of this order no longer exists. Choose another." }; }
      const r = approveOrder(so, id, who.name, at);
      if ("error" in r) return r;
      const release = releaseOrder(r.value.order, facts.projectName(r.value.order.projectId));
      return { value: r.value.orders, message: release.text, release, id };
    }
    case "so-copy": { const r = copyOrder(so, id, who.name, at); return "error" in r ? r : { value: r.value.orders, message: `Next month's order ${r.value.id} is a draft. Check it, then approve it.`, id: r.value.id }; }
    case "so-remove": return plain(removeDraft(so, id), "Draft removed.");
    default: return { error: "That request is not understood." };
  }
}

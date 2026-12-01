/**
 * close-out.ts
 *
 * What it does: closing a proposal (DECISIONS 414): what each partner actually spent (from its completion report, PCR), its admin charge, and what happens to money left over.
 * Who calls it: actions.ts and the tests. Depends on: types.ts and proposals.ts. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: OUTCOMES records the decision about leftover money; it never moves money. Finance acts on it in its own systems.
 * - Rule: leftover money goes to general (surplus) funds unless the funder asked for a refund or it was agreed to use it on another proposal. Moving it names that proposal, and both proposals' logs say so.
 * - Rule: a closed proposal takes no more changes, payments or releases.
 */

import { agreedValue, proposalOf, put, receivedValue } from "./proposals.js";
import type { CloseOut, Done, Proposals, Underspend } from "./types.js";

const money = (n: unknown): number => Math.round((Number(n) || 0) * 100) / 100;

export function closeProposal(ps: Proposals, id: string, input: { actuals: unknown; underspend: unknown; amount: unknown; movedTo?: unknown; note?: unknown }, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  if (!p) return { error: "That proposal was not found." };
  if (p.closeOut) return { error: "This proposal is already closed." };
  const underspend: Underspend = (["general", "refund", "moved", "none"] as const).find((x) => x === input.underspend) ?? "none";
  const amount = money(input.amount);
  if (underspend !== "none" && !(amount > 0)) return { error: "Give the amount left over." };
  const movedTo = String(input.movedTo ?? "").trim();
  if (underspend === "moved" && (!movedTo || movedTo === id || !proposalOf(ps, movedTo))) return { error: "Choose the proposal the money moves to." };
  const actuals = (Array.isArray(input.actuals) ? input.actuals : []).map((a: { partnerId?: unknown; cost?: unknown; admin?: unknown; note?: unknown }) => ({ partnerId: String(a.partnerId ?? ""), cost: money(a.cost), admin: money(a.admin), note: String(a.note ?? "").trim().slice(0, 200) })).filter((a) => a.partnerId !== "");
  const closeOut: CloseOut = { actuals, underspend, amount: underspend === "none" ? 0 : amount, ...(underspend === "moved" ? { movedTo } : {}), note: String(input.note ?? "").trim().slice(0, 500), at, by };
  const words = underspend === "general" ? `${amount} ${p.currency} left over goes to general funds` : underspend === "refund" ? `${amount} ${p.currency} left over is refunded to the funder` : underspend === "moved" ? `${amount} ${p.currency} left over moves to ${movedTo}` : "nothing left over";
  let next = put(ps, { ...p, closeOut, log: [...p.log, { at, by, text: `Closed: agreed ${agreedValue(p)}, received ${receivedValue(p)} ${p.currency}; ${words}.` }] });
  if (underspend === "moved") { const to = proposalOf(next, movedTo)!; next = put(next, { ...to, log: [...to.log, { at, by, text: `${amount} ${p.currency} moved in from ${id}, as agreed with the funder.` }] }); }
  return { value: next };
}

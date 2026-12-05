/**
 * approval.ts
 *
 * What it does: the approval of messages before they leave OUTCOMES (DECISIONS 514). A person approves a message, or many at once; only an approved message is sent by email or put in a download. An approval can be withdrawn while the message still waits.
 * Who calls it: request.ts (the requests obx-approve and obx-export), the server's sending (modules/00-platform/outcomes/outbox-send.ts) and the Communications page. Depends on: the types only. Pure: the outbox in, the new outbox out.
 * Data flow: the outbox, the exact IDs a person ticked, who and when in; the outbox with those messages approved (or the approval withdrawn), and how many changed, out.
 *
 * Rules:
 * - Rule (Faisal): a person approves every message before it goes to a donor. Several can be ticked and approved together.
 * - Rule: an approval acts on the exact messages named, never on a filter or a rule that could catch a message made later.
 * - Rule: only a message that still waits (Created) is approved or has its approval withdrawn. One already exported, sent or failed is a record and is left as it is.
 * - Rule: a message made before approvals existed, and already exported or sent, is not asked for one.
 */

import type { Instruction, Outbox } from "./types.js";

// --- Reading ---
export const isApproved = (i: Instruction): boolean => i.approved !== undefined;
// A message that waits for a person's approval: created, and not approved yet.
export const needsApproval = (i: Instruction): boolean => i.status === "queued" && !isApproved(i);
// A message that may leave now: created and approved.
export const mayLeave = (i: Instruction): boolean => i.status === "queued" && isApproved(i);

// --- Approving, or withdrawing an approval ---
export function setApproval(box: Outbox, ids: string[], on: boolean, by: string, at: string): { value: Outbox; changed: number; left: number } {
  const want = new Set(ids);
  let changed = 0, left = 0;
  const records = box.records.map((i) => {
    if (!want.has(i.id)) return i;
    if (i.status !== "queued" || isApproved(i) === on) { left++; return i; }
    changed++;
    if (on) return { ...i, approved: { by, at } };
    const { approved: _gone, ...rest } = i;
    return rest;
  });
  return { value: { ...box, records }, changed, left };
}

// --- The request obx-approve: { ids, off? } ---
export function applyApproval(box: Outbox, body: Record<string, unknown>, by: string, at: string): { value: Outbox; message: string; changed: number } | { error: string } {
  const ids = Array.isArray(body["ids"]) ? (body["ids"] as unknown[]).filter((x): x is string => typeof x === "string") : [];
  if (ids.length === 0) return { error: "Choose at least one message." };
  const on = body["off"] !== true;
  const r = setApproval(box, ids, on, by, at);
  const n = (x: number): string => `${x} message${x === 1 ? "" : "s"}`;
  if (r.changed === 0) return { error: on ? "Nothing to approve: the chosen messages are already approved, or no longer waiting." : "Nothing to withdraw: the chosen messages are not approved, or have already left." };
  const rest = r.left > 0 ? ` ${n(r.left)} left as ${r.left === 1 ? "it was" : "they were"}.` : "";
  return { value: r.value, changed: r.changed, message: on ? `${n(r.changed)} approved. ${r.changed === 1 ? "It" : "They"} can now be sent or downloaded.${rest}` : `Approval withdrawn from ${n(r.changed)}.${rest}` };
}

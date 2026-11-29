/**
 * resolve.ts
 *
 * What it does: works out, for one message, who it is from, who it replies to and who it goes to (DECISIONS 356), and lists what a download should warn about.
 * Who calls it: the download (modules/23-outbox/request.ts) and the Communications page. Depends on: types.ts. Pure.
 * Data flow: the senders and rules, and a message's kind, benefit and words in; the resolved from, reply-to and to out.
 *
 * Rules:
 * - Rule: the first rule that fits the kind and the benefit wins. A message no rule fits has empty from and reply-to columns and the download says so, because a mailing tool should not guess who is sending.
 * - Rule (safety): a filled variable has line breaks, brackets, quotes and commas taken out, so a donor name can never add a header or a second recipient.
 * - Rule: "to" is the donor's email by default. A rule may put an address of the organisation there instead, which is how a test run sends everything to staff first.
 */

import type { SendRule, Sender, Senders } from "./types.js";

export interface Resolved { ruleId: string; from: string; fromAddress: string; replyTo: string; to: string; confirmed: boolean }
export interface MessageForSend { kind: string; benefit: string; email: string; mergeValues: Record<string, string> }

const clean = (t: string): string => t.replace(/[\r\n<>",;]+/g, " ").replace(/\s+/g, " ").trim();
export const fillVariables = (text: string, values: Record<string, string>): string => clean(text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_m, id: string) => values[id] ?? ""));

export const ruleFor = (rules: SendRule[], kind: string, benefit: string): SendRule | undefined =>
  rules.find((r) => (r.kinds.length === 0 || r.kinds.includes(kind)) && (r.benefit === "" || r.benefit.toLowerCase() === benefit.toLowerCase()));

export function resolveSend(s: Partial<Senders> | undefined, m: MessageForSend): Resolved | null {
  const rule = ruleFor(s?.rules ?? [], m.kind, m.benefit);
  const by = (id: string): Sender | undefined => (s?.senders ?? []).find((x) => x.id === id);
  const from = rule ? by(rule.from) : undefined;
  if (!rule || !from) return null;
  const values = { ...m.mergeValues, donor_email: m.email };
  const name = fillVariables(rule.fromName, values) || from.name;
  const reply = rule.replyTo !== "" ? by(rule.replyTo) : undefined;
  return { ruleId: rule.id, from: name !== "" ? `${name} <${from.address}>` : from.address, fromAddress: from.address, replyTo: reply?.address ?? "", to: fillVariables(rule.to, values), confirmed: from.confirmed };
}

// What a download should say about the senders of the messages in it.
export function sendProblems(s: Partial<Senders> | undefined, rows: MessageForSend[], kindName: (k: string) => string): string[] {
  if ((s?.senders ?? []).length === 0 && (s?.rules ?? []).length === 0) return []; // Rule: an organisation that has set nothing up is not nagged; the columns stay empty as before
  const out: string[] = [];
  const none = new Set<string>(), unconfirmed = new Set<string>();
  for (const m of rows) {
    const r = resolveSend(s, m);
    if (!r) none.add(kindName(m.kind)); else if (!r.confirmed) unconfirmed.add(r.fromAddress);
  }
  if (none.size > 0) out.push(`No sending rule fits ${[...none].join(", ")}, so their From and Reply-to columns are empty. Add a rule under Who messages come from.`);
  if (unconfirmed.size > 0) out.push(`Not yet confirmed as allowed to send: ${[...unconfirmed].join(", ")}. Confirm each with your mailing tool or CRM, then tick it under Who messages come from.`);
  return out;
}

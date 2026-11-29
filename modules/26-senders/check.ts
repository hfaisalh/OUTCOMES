/**
 * check.ts
 *
 * What it does: reads a list of senders and rules sent by the Communications page and either cleans it or says in words what is wrong (DECISIONS 356).
 * Who calls it: the outbox request (modules/23-outbox/request.ts). Depends on: types.ts and the kinds of message. Pure.
 * Data flow: whatever the page sent in; a clean list, or one sentence saying what to fix, out.
 *
 * Rules:
 * - Rule (safety): an address, a name and a "to" never hold a line break, an angle bracket, a quote or a comma, so nothing typed here can add a header to a message or send it to a second person.
 * - Rule: every rule names a sender that exists, and a reply-to that exists or is empty. Deleting a sender that a rule uses is refused with the rule named.
 * - Rule: an address is used once. Two senders with the same address are refused.
 */

import { KINDS } from "../23-outbox/types.js";
import { DEFAULT_TO, MAX_RULES, MAX_SENDERS, SEND_VARIABLES, type Senders } from "./types.js";

const BAD = /[\r\n<>",;]/;
const ADDRESS = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

// A text with variables is fine when every {{name}} in it is a known variable.
const unknownVariable = (t: string): string => [...t.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1] as string).find((v) => !SEND_VARIABLES.some((x) => x.id === v)) ?? "";

export function cleanSenders(raw: unknown): { value: Senders } | { error: string } {
  const body = obj(raw);
  const rawSenders = arr(body["senders"]), rawRules = arr(body["rules"]);
  if (rawSenders.length > MAX_SENDERS) return { error: `At most ${MAX_SENDERS} senders.` };
  if (rawRules.length > MAX_RULES) return { error: `At most ${MAX_RULES} rules.` };
  const used = new Set<string>(), taken = new Set<string>();
  const senders: Senders["senders"] = [];
  for (const [n, s] of rawSenders.map(obj).entries()) {
    const label = str(s["label"], 60), name = str(s["name"], 80), address = str(s["address"], 120).toLowerCase();
    if (label === "" && name === "" && address === "") continue; // an empty row is not a sender
    if (label === "") return { error: `Sender ${n + 1} needs a label, so a rule can name it.` };
    if (!ADDRESS.test(address)) return { error: `The address of "${label}" is not an email address (one address, no spaces, no brackets or commas).` };
    if (BAD.test(name)) return { error: `The name of "${label}" cannot hold line breaks, brackets, quotes or commas.` };
    if (used.has(address)) return { error: `The address ${address} is used twice. Each sender has its own address.` };
    used.add(address);
    let id = str(s["id"], 24).replace(/[^a-z0-9-]/gi, "");
    if (id === "" || taken.has(id)) { let k = n + 1; while (taken.has(`snd-${k}`)) k++; id = `snd-${k}`; }
    taken.add(id);
    senders.push({ id, label, name, address, confirmed: s["confirmed"] === true });
  }
  const has = (id: string): boolean => senders.some((s) => s.id === id);
  const rules: Senders["rules"] = [];
  for (const [n, r] of rawRules.map(obj).entries()) {
    const from = str(r["from"], 24), replyTo = str(r["replyTo"], 24), benefit = str(r["benefit"], 120), fromName = str(r["fromName"], 120);
    const to = str(r["to"], 200) || DEFAULT_TO;
    const kinds = [...new Set(arr(r["kinds"]).filter((k): k is string => typeof k === "string" && KINDS.some((x) => x.id === k)))];
    if (!has(from)) return { error: `Rule ${n + 1} has no sender, or its sender was removed. Choose who it sends from.` };
    if (replyTo !== "" && !has(replyTo)) return { error: `Rule ${n + 1} replies to a sender that does not exist.` };
    for (const [what, t] of [["to", to], ["sender name", fromName]] as const) {
      if (/[\r\n<>",;]/.test(t.replace(/\{\{[^}]*\}\}/g, ""))) return { error: `Rule ${n + 1}: the ${what} cannot hold line breaks, brackets, quotes or commas.` };
      const u = unknownVariable(t);
      if (u !== "") return { error: `Rule ${n + 1}: {{${u}}} is not a variable. Use ${SEND_VARIABLES.map((v) => `{{${v.id}}}`).join(", ")}.` };
    }
    rules.push({ id: `rule-${n + 1}`, kinds, benefit, to, from, fromName, replyTo });
  }
  return { value: { senders, rules } };
}

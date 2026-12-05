/**
 * communications-senders.ts
 *
 * What it does: draws the "Who messages come from" card of the Communications page (DECISIONS 356): the registered sender addresses, the rules that say which sender, reply-to and "to" each kind of message uses, and a short table of what each kind of message does today.
 * Who calls it: communications-page.ts. Depends on: the sender rules (modules/26-senders) and esc from app/shared/pages.ts. Pure: it takes the outbox and the draft and returns HTML.
 * Data flow: the saved senders and rules, or the draft being edited, in; HTML out. Typing is kept by communications-senders-events.ts, and Save sends the whole list.
 *
 * Rules:
 * - Rule: a person edits a draft, and nothing is saved until Save, so a half-made rule never changes a download.
 * - Rule: "Confirmed" is the organisation's own tick that the address may send from its mailing tool or CRM. OUTCOMES says it cannot check this yet.
 */

import { KINDS } from "../../modules/23-outbox/types";
import { resolveSend } from "../../modules/26-senders/resolve";
import { SEND_VARIABLES, type Senders } from "../../modules/26-senders/types";
import { esc } from "../shared/pages";

export const draftOf = (saved: Partial<Senders> | undefined, draft: Senders | undefined): Senders => draft ?? { senders: saved?.senders ?? [], rules: saved?.rules ?? [] };

const options = (list: { id: string; label: string }[], current: string, empty: string): string => `<option value=""${current === "" ? " selected" : ""}>${esc(empty)}</option>${list.map((o) => `<option value="${esc(o.id)}"${o.id === current ? " selected" : ""}>${esc(o.label)}</option>`).join("")}`;

export function sendersCard(saved: Partial<Senders> | undefined, draft: Senders | undefined): string {
  const d = draftOf(saved, draft);
  const senderRow = (s: Senders["senders"][number], n: number): string => `<tr><td><input data-snd="s:${n}:label" value="${esc(s.label)}" aria-label="Sender ${n + 1} label" placeholder="Reports"></td><td><input data-snd="s:${n}:name" value="${esc(s.name)}" aria-label="Sender ${n + 1} name" placeholder="Name shown to the donor"></td><td><input data-snd="s:${n}:address" type="email" value="${esc(s.address)}" aria-label="Sender ${n + 1} address" placeholder="reports@example.org" autocomplete="off"></td><td><label class="obx-check"><input data-snd="s:${n}:confirmed" type="checkbox"${s.confirmed ? " checked" : ""}> Confirmed</label></td><td><button type="button" data-snd-act="del-sender" data-n="${n}" aria-label="Remove sender ${n + 1}">Remove</button></td></tr>`;
  const senderList = d.senders.map((s) => ({ id: s.id, label: s.label || s.address }));
  const ruleRow = (r: Senders["rules"][number], n: number): string => `<tr><td><select data-snd="r:${n}:kind" aria-label="Rule ${n + 1} kind of message">${options(KINDS.map((k) => ({ id: k.id, label: k.label })), r.kinds[0] ?? "", "Every kind")}</select></td><td><input data-snd="r:${n}:benefit" value="${esc(r.benefit)}" aria-label="Rule ${n + 1} benefit" placeholder="Every benefit"></td><td><select data-snd="r:${n}:from" aria-label="Rule ${n + 1} from">${options(senderList, r.from, "Choose")}</select></td><td><input data-snd="r:${n}:fromName" value="${esc(r.fromName)}" aria-label="Rule ${n + 1} name shown" placeholder="Uses the sender's name"></td><td><select data-snd="r:${n}:replyTo" aria-label="Rule ${n + 1} reply to">${options(senderList, r.replyTo, "Same as From")}</select></td><td><input data-snd="r:${n}:to" value="${esc(r.to)}" aria-label="Rule ${n + 1} to" placeholder="{{donor_email}}"></td><td><button type="button" data-snd-act="del-rule" data-n="${n}" aria-label="Remove rule ${n + 1}">Remove</button></td></tr>`;
  const today = KINDS.map((k) => {
    const r = resolveSend(saved, { kind: k.id, benefit: "", email: "", mergeValues: {} });
    return `<tr><td>${esc(k.label)}</td><td>${r ? esc(r.fromAddress) : '<span class="muted">No rule fits</span>'}</td><td>${r ? esc(r.replyTo || "same as From") : ""}</td><td>${r ? (r.confirmed ? "Confirmed" : "Not confirmed yet") : ""}</td></tr>`;
  }).join("");
  return `<div class="card obx-set" id="obx-senders"><h2>Who messages come from</h2>
    <p class="muted">Register the addresses you send from, then say which one each kind of message uses. The file you download carries the result in its From, Reply-to and email columns. Amal Platform cannot check an address yet, so tick Confirmed once your mailing tool or CRM allows it.</p>
    <h3>Senders</h3>
    <div class="tablewrap"><table><thead><tr><th>Label</th><th>Name shown</th><th>Address</th><th>Allowed</th><th><span class="sr-only">Remove</span></th></tr></thead><tbody>${d.senders.map(senderRow).join("") || '<tr><td colspan="5" class="muted">No senders yet.</td></tr>'}</tbody></table></div>
    <p><button type="button" data-snd-act="add-sender">Add a sender</button></p>
    <h3>Rules</h3>
    <p class="muted">The first rule that fits a message is used, so put a specific rule above a general one. Name shown and To may use ${SEND_VARIABLES.map((v) => `<code>{{${v.id}}}</code>`).join(", ")}. To is the donor's email unless you put an address of your own there, which is a safe way to test: every message then goes to you.</p>
    <div class="tablewrap"><table><thead><tr><th>Kind</th><th>Benefit</th><th>From</th><th>Name shown</th><th>Reply to</th><th>To</th><th><span class="sr-only">Remove</span></th></tr></thead><tbody>${d.rules.map(ruleRow).join("") || '<tr><td colspan="7" class="muted">No rules yet. Messages download with empty From and Reply-to.</td></tr>'}</tbody></table></div>
    <p><button type="button" data-snd-act="add-rule"${d.senders.length === 0 ? " disabled" : ""}>Add a rule</button> <button type="button" data-snd-act="save" class="primary">Save senders and rules</button></p>
    <h3>What each kind does today</h3>
    <div class="tablewrap"><table><thead><tr><th>Kind</th><th>From</th><th>Reply to</th><th>Sender</th></tr></thead><tbody>${today}</tbody></table></div></div>`;
}

/**
 * actions.ts
 *
 * What it does: every request of the Governance screens (gov-*), applied by one pure function so the server and the tests behave the same (DECISIONS 515).
 * Who calls it: the server (modules/00-platform/outcomes/governance.ts) and the tests. Depends on: every rule file of this module. Pure: the records, the request, who and when in; the new records and a line for the screen out.
 *
 * The requests:
 *   gov-profile-save { form }            gov-profile-confirm            gov-answer { file?, question, answer }
 *   gov-protocol-save { form }
 *   gov-file-open { kind, refId, name }  gov-file-save { id, form }     gov-file-decide { id, result }
 *   gov-mou-new { kind, refId, name }    gov-mou-save { id, form }      gov-mou-send { id }          gov-mou-sign { id }
 *   gov-mou-countersign { id, names, on } gov-mou-reopen { id }         gov-mou-renew { id }         gov-mou-end { id, why }    gov-mou-remove { id }
 *   gov-mandate-new                      gov-mandate-save { id, form }  gov-mandate-send { id }      gov-mandate-sign { id }
 *   gov-mandate-decline { id, why }      gov-mandate-reopen { id }      gov-mandate-remove { id }
 *   gov-call-new { mandateId }           gov-call-save { id, form }     gov-call-issue { id }        gov-call-close { id }      gov-call-remove { id }
 *
 * Rule: a request this file does not know returns null, so the caller can say it is not understood.
 */

import { setAnswer } from "./assessment.js";
import { closeCall, draftFromMandate, issueCall, saveCall } from "./calls.js";
import { changeFile, decideFile, isKind, openFile, saveFile } from "./files.js";
import { declineMandate, newMandate, refOf, reopenMandate, saveMandate, sendMandate, signMandate } from "./mandates.js";
import { confirmProfile, saveProfile } from "./profile.js";
import { countersignMou, endMou, inForce, mouOf, newMou, reopenMou, saveMou, sendMou, signMou } from "./mous.js";
import { saveProtocol } from "./protocol.js";
import { withMous, type Call, type Done, type DueFile, type Governance, type Mandate, type Mou, type Stamp, type SubjectKind } from "./types.js";

const str = (b: Record<string, unknown>, k: string): string => (typeof b[k] === "string" ? (b[k] as string) : "");
const put = <T extends { id: string }>(list: T[], item: T): T[] => list.map((x) => (x.id === item.id ? item : x));

export function applyGovernanceAction(saved: Governance, body: Record<string, unknown>, by: string, at: string): Done | null {
  const g = withMous(saved);
  const action = str(body, "action"), who: Stamp = { by, at }, id = str(body, "id");
  const mandate = (): Mandate | undefined => g.mandates.find((m) => m.id === id);
  const call = (): Call | undefined => g.calls.find((c) => c.id === id);
  const file = (fid = id): DueFile | undefined => g.files.find((x) => x.id === fid);
  const onMandate = (r: { value: Mandate } | { error: string }, message: string): Done => ("error" in r ? r : { value: { ...g, mandates: put(g.mandates, r.value) }, message });
  const onCall = (r: { value: Call } | { error: string }, message: string): Done => ("error" in r ? r : { value: { ...g, calls: put(g.calls, r.value) }, message });
  const none = (what: string): Done => ({ error: `That ${what} is not found.` });

  // --- The standing profile and its assessment ---
  if (action === "gov-profile-save") { const r = saveProfile(g.profile, body["form"], who); return "error" in r ? r : { value: { ...g, profile: r.value }, message: "Saved. Confirm the profile as current when it is complete." }; }
  if (action === "gov-profile-confirm") { const r = confirmProfile(g.profile, who); return "error" in r ? r : { value: { ...g, profile: r.value }, message: "The profile is confirmed as current for 12 months." }; }
  if (action === "gov-answer") {
    const fid = str(body, "file");
    if (fid === "") { // the organisation's own assessment
      const r = setAnswer(g.profile.answers, body["question"], body["answer"]);
      if ("error" in r) return r;
      const { confirmed: _was, ...rest } = g.profile;
      return { value: { ...g, profile: { ...rest, answers: r.value, changed: who } }, message: "" };
    }
    const x = file(fid);
    if (!x) return none("file");
    const r = setAnswer(x.answers, body["question"], body["answer"]);
    return "error" in r ? r : { value: { ...g, files: put(g.files, changeFile(x, { answers: r.value }, who)) }, message: "" };
  }

  // --- The protocol ---
  if (action === "gov-protocol-save") { const r = saveProtocol(g.protocol, body["form"]); return "error" in r ? r : { value: { ...g, protocol: r.value }, message: "The governance protocol is saved." }; }

  // --- The due diligence library ---
  if (action === "gov-file-open") {
    if (!isKind(body["kind"])) return { error: "Say whether it is a partner, a funder or another organisation." };
    const r = openFile(g.files, g.counter + 1, body["kind"], str(body, "refId"), str(body, "name"), who);
    return "error" in r ? r : { value: { ...g, files: r.files, counter: r.made ? g.counter + 1 : g.counter }, message: r.made ? "The file is opened." : "", openId: r.id };
  }
  if (action === "gov-file-save") { const x = file(); if (!x) return none("file"); const r = saveFile(x, body["form"], who); return "error" in r ? r : { value: { ...g, files: put(g.files, r.value) }, message: "Saved." }; }
  if (action === "gov-file-decide") {
    const x = file(); if (!x) return none("file");
    // Rule (DECISIONS 516): full due diligence is done under an MoU, so an approval is recorded only while one is in force with that organisation. Declining needs none.
    const r = decideFile(x, body["result"], who);
    if (!("error" in r) && body["result"] !== "declined" && !inForce(mouOf(g.mous, x.kind, x.refId, x.name), at.slice(0, 10))) return { error: "Sign an MoU with this organisation first. Full due diligence is shared under it, so an approval is recorded only while an MoU is in force." }; return "error" in r ? r : { value: { ...g, files: put(g.files, r.value) }, message: `Recorded. The file is valid until ${r.value.decision?.until.split("-").reverse().join("/")}.` };
  }

  // --- Memoranda of understanding ---
  if (action === "gov-mou-new" || action === "gov-mou-renew") {
    const old = action === "gov-mou-renew" ? g.mous.find((m) => m.id === id) : undefined;
    if (action === "gov-mou-renew" && !old) return none("MoU");
    if (!old && !isKind(body["kind"])) return { error: "Say whether it is a partner, a funder or another organisation." };
    const r = newMou(g.mous, g.counter + 1, refOf("MOU", g.counter + 1), old ? old.kind : (body["kind"] as SubjectKind), old ? old.refId : str(body, "refId"), old ? old.name : str(body, "name"), who, old);
    return "error" in r ? r : { value: { ...g, mous: [...g.mous, r.value], counter: g.counter + 1 }, message: old ? `${r.value.ref} is started as version ${r.value.version}, with the wording of ${old.ref}.` : `${r.value.ref} is drafted with the mutual wording.`, openId: r.value.id };
  }
  if (action.startsWith("gov-mou-")) {
    const m = g.mous.find((x) => x.id === id);
    if (!m) return none("MoU");
    const on = (r: { value: Mou } | { error: string }, message: string): Done => ("error" in r ? r : { value: { ...g, mous: put(g.mous, r.value) }, message });
    if (action === "gov-mou-save") return on(saveMou(m, body["form"]), "Saved.");
    if (action === "gov-mou-send") { const r = sendMou(m, g.protocol, who); return on(r, "error" in r ? "" : `Sent for signature. ${r.value.needed} of our signature${r.value.needed === 1 ? " is" : "s are"} needed, then theirs.`); }
    if (action === "gov-mou-sign") { const r = signMou(m, g.protocol, who); return on(r, "error" in r ? "" : r.value.status === "countersign" ? "Signed. Our side is complete: send it to the other organisation, then record their signature." : `Signed. ${r.value.needed - r.value.signatures.length} more of ours needed.`); }
    if (action === "gov-mou-countersign") {
      const r = countersignMou(m, body["names"], body["on"], who);
      if ("error" in r) return r;
      // The version it replaces ends the day this one comes into force.
      const mous = put(g.mous, r.value).map((x) => (x.id === m.replaces && x.status === "signed" ? { ...x, status: "ended" as const, ended: { by, at, why: `Replaced by ${m.ref}, version ${m.version}.` } } : x));
      return { value: { ...g, mous }, message: `${m.ref} is in force until ${(r.value.until ?? "").split("-").reverse().join("/")}.` };
    }
    if (action === "gov-mou-reopen") return on(reopenMou(m), `${m.ref} is a draft again. Its signatures were cleared.`);
    if (action === "gov-mou-end") return on(endMou(m, body["why"], who), `${m.ref} is ended.`);
    if (action === "gov-mou-remove") return m.status === "draft" ? { value: { ...g, mous: g.mous.filter((x) => x.id !== m.id) }, message: `${m.ref} was removed.` } : { error: "Only a draft can be removed. An MoU that was sent for signature is kept as a record." };
    return null;
  }

  // --- Mandates ---
  if (action === "gov-mandate-new") { const m = newMandate(g.counter + 1, who); return { value: { ...g, mandates: [...g.mandates, m], counter: g.counter + 1 }, message: `${m.ref} is started as a draft.`, openId: m.id }; }
  if (action.startsWith("gov-mandate-")) {
    const m = mandate();
    if (!m) return none("mandate");
    if (action === "gov-mandate-save") return onMandate(saveMandate(m, body["form"]), "Saved.");
    if (action === "gov-mandate-send") { const r = sendMandate(m, g.protocol, who); return onMandate(r, "error" in r ? "" : `Sent for signature. ${r.value.needed} signature${r.value.needed === 1 ? " is" : "s are"} needed.`); }
    if (action === "gov-mandate-sign") { const r = signMandate(m, g.protocol, who); return onMandate(r, "error" in r ? "" : r.value.status === "approved" ? `Signed. ${m.ref} is approved.` : `Signed. ${r.value.needed - r.value.signatures.length} more needed.`); }
    if (action === "gov-mandate-decline") return onMandate(declineMandate(m, g.protocol, body["why"], who), `${m.ref} is declined.`);
    if (action === "gov-mandate-reopen") return onMandate(reopenMandate(m, g.calls.some((c) => c.mandateId === m.id)), `${m.ref} is a draft again. Its signatures were cleared.`);
    if (action === "gov-mandate-remove") return m.status === "draft" ? { value: { ...g, mandates: g.mandates.filter((x) => x.id !== m.id) }, message: `${m.ref} was removed.` } : { error: "Only a draft can be removed. A mandate that was sent for signature is kept as a record." };
    return null;
  }

  // --- Calls for proposal ---
  if (action === "gov-call-new") {
    const m = g.mandates.find((x) => x.id === str(body, "mandateId"));
    if (!m) return none("mandate");
    if (m.status !== "approved") return { error: "A call for proposal is made from an approved mandate. This one is not approved yet." };
    const c = draftFromMandate(m, g.profile, g.counter + 1, refOf("CFP", g.counter + 1), who);
    return { value: { ...g, calls: [...g.calls, c], counter: g.counter + 1 }, message: `${c.ref} is drafted from ${m.ref}. What was already known is filled in.`, openId: c.id };
  }
  if (action.startsWith("gov-call-")) {
    const c = call();
    if (!c) return none("call");
    if (action === "gov-call-save") return onCall(saveCall(c, body["form"]), "Saved.");
    if (action === "gov-call-issue") return onCall(issueCall(c, g.mandates.find((m) => m.id === c.mandateId), who), `${c.ref} is issued. It can no longer be changed.`);
    if (action === "gov-call-close") return onCall(closeCall(c, who), `${c.ref} is closed.`);
    if (action === "gov-call-remove") return c.status === "draft" ? { value: { ...g, calls: g.calls.filter((x) => x.id !== c.id) }, message: `${c.ref} was removed.` } : { error: "Only a draft can be removed. An issued call is kept as a record." };
    return null;
  }
  return null;
}

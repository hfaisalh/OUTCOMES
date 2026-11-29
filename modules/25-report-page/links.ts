/**
 * links.ts
 *
 * What it does: what staff can do to a report link (DECISIONS 355): switch one off (revoke), switch off every link for a donor, make a new one (reissue), and forget the plain password once the file carrying it has been downloaded.
 * Who calls it: the outbox request (modules/23-outbox/request.ts) and the tests. Depends on: the outbox types and access.ts. Pure: a new token, a new password and its hash are passed in.
 * Data flow: the outbox and a request in; the new outbox out.
 *
 * Rules:
 * - Rule: revoking never deletes anything. The message, its status and its log stay, so the history stays; only the page stops opening. A revoked link answers exactly as a link that never existed.
 * - Rule: reissuing replaces the token and the password, so the old link and the old password stop working at once, and puts the message back to queued so it is in the next download. The log and the count of times opened are kept, with a line that it was reissued.
 * - Rule: after a download the plain password is erased from the message and from its values. Only the hash is left, so a lost file means a reissue, never a second look at the password.
 */

import type { Instruction, Outbox } from "../23-outbox/types.js";
import { addAccess, accessOf } from "./access.js";

export function revokeLinks(box: Outbox, match: (i: Instruction) => boolean, at: string): { value: Outbox; changed: number } {
  let changed = 0;
  const records = box.records.map((i) => {
    if (!match(i) || accessOf(i.access).revokedAt !== "") return i;
    changed++;
    return { ...i, access: { ...addAccess(i.access, "revoked", at), revokedAt: at, code: undefined } };
  });
  return { value: { ...box, records }, changed };
}

export interface Fresh { token: string; password: string; hash: string }

export function reissueLink(box: Outbox, id: string, fresh: Fresh, org: string, at: string): { value: Outbox } | { error: string } {
  const i = box.records.find((x) => x.id === id);
  if (!i) return { error: "That message is not in the outbox." };
  const base = box.settings.baseUrl.replace(/\/+$/, "");
  const link = `${base}/r/${org}/${fresh.token}`;
  const cur = accessOf(i.access);
  const access = { ...addAccess({ ...cur, passwordHash: fresh.hash, passwordPlain: fresh.password, revokedAt: "", code: undefined }, "reissued", at) };
  const next: Instruction = { ...i, reportToken: fresh.token, reportLink: link, access, status: "queued", statusAt: at, statusNote: "Reissued: the old link and password no longer work. Download this message again.", mergeValues: { ...i.mergeValues, report_link: link, report_password: fresh.password } };
  return { value: { ...box, records: box.records.map((x) => (x.id === id ? next : x)) } };
}

// After a download: the plain password goes, the hash stays.
export function forgetPasswords(box: Outbox, ids: string[]): Outbox {
  const want = new Set(ids);
  return { ...box, records: box.records.map((i) => (want.has(i.id) && i.access ? { ...i, access: { ...i.access, passwordPlain: "" }, mergeValues: { ...i.mergeValues, report_password: "" } } : i)) };
}

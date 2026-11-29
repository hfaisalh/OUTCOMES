/**
 * public.ts
 *
 * What it does: the outbox as a staff screen may see it (DECISIONS 355): every secret blanked, and the access log trimmed to the latest tries. The report links stay, because staff copy them, but the hash, the plain password, the emailed code and the password inside the merge values do not leave the server.
 * Who calls it: the server's answer (modules/00-platform/outcomes/state.ts) and the demo. Depends on: the outbox types. Pure.
 * Data flow: the outbox in; the same shape with the secrets blanked out.
 *
 * Rules:
 * - Rule (privacy): a staff screen is never given a password, a hash or a code. It can tell that a message has a password, never what it is.
 * - Rule: a screen is given the latest 10 tries of a message, which is enough to see what happened, and the totals, which are kept apart.
 */

import type { Instruction, Outbox } from "../23-outbox/types.js";
import { accessOf } from "./access.js";

export function publicInstruction(i: Instruction, emailMask = ""): Instruction & { hasPassword: boolean; emailMask: string } {
  const a = accessOf(i.access);
  return { ...i, email: "", mergeValues: { ...i.mergeValues, report_password: i.mergeValues["report_password"] ? "(in the file)" : "" }, access: { ...a, passwordHash: "", passwordPlain: "", code: undefined, log: a.log.slice(-10) }, hasPassword: a.passwordHash !== "" || a.passwordPlain !== "", emailMask };
}

export function publicOutbox(box: Outbox, maskOf: (donorId: string) => string = () => "", host: NonNullable<Outbox["host"]> = { codesByEmail: false }): Outbox {
  return { ...box, records: box.records.map((i) => publicInstruction(i, maskOf(i.donorId))), host };
}

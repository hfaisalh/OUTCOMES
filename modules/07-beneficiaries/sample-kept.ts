/**
 * sample-kept.ts
 *
 * What it does: gives a sandbox's sample one removed record (DECISIONS 508), so the "Removed records" card, opening with a reason and putting back can be tried without removing anyone first. And takes it away again with the sample.
 * Who calls it: the server's sample step (modules/00-platform/outcomes/sample.ts), after the sample setup is loaded or removed. Depends on: the register rules and kept.ts. Pure: no database.
 * Rule: invented data only. The record is marked `sample`, like every sample beneficiary, so removing the sample never touches a real removed record.
 */

import { addBeneficiary, type Register } from "./beneficiaries.js";
import { keptOf, removeToKept } from "./kept.js";

export const SAMPLE_KEPT_NAME = "Sample Former Student";

/** Adds one invented person and removes them straight away, with a reason, as staff would. Nothing changes if it cannot be done. */
export function withSampleKept(reg: Register, at: string): Register {
  if (keptOf(reg).some((k) => k.record.sample === true)) return reg;
  const made = addBeneficiary(reg, "person", { name: SAMPLE_KEPT_NAME, dob: "2009-05-14", gender: "male", idNumber: "SMP-KEPT-1", guardian: "Sample Guardian", guardianRelation: "uncle", area: "North District", notes: "Invented record, removed so the Removed records card can be tried." }, true, at.slice(0, 10), "staff");
  if ("error" in made) return reg;
  const marked: Register = { ...made.value, records: made.value.records.map((b) => (b.id === made.id ? { ...b, sample: true as const } : b)) };
  const gone = removeToKept(marked, made.id, 0, { side: "staff", name: "Sample data" }, { reason: "left", note: "Finished the course (invented)" }, at);
  return "error" in gone ? reg : gone.value;
}

export const withoutSampleKept = (reg: Register): Register => (reg.kept ? { ...reg, kept: reg.kept.filter((k) => k.record.sample !== true) } : reg);

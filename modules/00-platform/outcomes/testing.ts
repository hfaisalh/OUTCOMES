/**
 * testing.ts
 *
 * What it does: saving a mark on the testing checklist (DECISIONS 510). Answers: qa-mark and qa-unmark.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts and the pure rules of modules/35-testing.
 * Data flow: the check's id, Works or Problem and a note in; the organisation's marks saved and sent back.
 *
 * Rule: only a sandbox keeps marks. The checklist is about invented data, so a live or stage organisation refuses.
 */

import { ALL_CHECKS } from "../../35-testing/all-checks.js";
import { applyTestingAction, keepKnown } from "../../35-testing/checks.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

export async function testingAction(c: OutCtx): Promise<HttpResponse> {
  const { config, b, at, a, fail, save, reply } = c;
  if (config.orgKind !== "test") return fail("The testing checklist is kept in a sandbox only.");
  const r = applyTestingAction(keepKnown(config.qaMarks ?? {}, ALL_CHECKS), ALL_CHECKS, b, a.claims.name, at);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  await save({ ...config, qaMarks: r.value });
  config.qaMarks = r.value;
  return reply({ qaMarks: r.value });
}

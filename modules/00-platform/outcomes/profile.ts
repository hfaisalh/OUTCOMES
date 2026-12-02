/**
 * profile.ts
 *
 * What it does: Saving the organisation's own profile (DECISIONS 452). Answers: profile-set.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of modules/32-org-profile.
 * Data flow: the request body in; the cleaned name and profile saved on the organisation's settings; both sent back.
 */

import { cleanProfile } from "../../32-org-profile/profile.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- profileSet ---
// Rule (DECISIONS 452): the organisation's own administrator sets its name and details. The change needs Edit of Setup, like every other setting (areas.ts).
export async function profileSet(c: OutCtx): Promise<HttpResponse> {
  const { config, b, fail, save, reply } = c;
  const r = cleanProfile(b["profile"], config.orgProfile);
  if ("error" in r) return fail(r.error);
  await save({ ...config, orgName: r.name, orgProfile: r.profile });
  Object.assign(config, { orgName: r.name, orgProfile: r.profile });
  return reply({ orgProfile: r.profile, orgName: r.name });
}

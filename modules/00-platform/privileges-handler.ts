/**
 * privileges-handler.ts
 *
 * What it does: the server side of the Privileges screen of the platform console (DECISIONS 428): reads the roles whose privileges were changed, and applies one change (a privilege switched on or off for a role, or a role put back to its usual set).
 * Who calls it: the platform console's actions in signin-handler.ts, which has already checked that the session is a platform administrator's. Depends on: the store, and the pure rules in modules/30-privileges/actions.ts.
 * Data flow: the request in; the rules decide; the changed roles are saved in the platform's own place, a sentence goes to the platform's activity, and the saved changes come back for the screen to draw.
 *
 * Rules:
 * - Rule: the changes are kept once, in the platform's own place, and apply to every organisation.
 * - Rule: a change reaches a person the next time they sign in, since a session carries the permissions it was given at sign-in.
 */

import { applyPrivilegeAction } from "../30-privileges/actions.js";
import { json, type Deps, type HttpResponse } from "./http.js";
import { PLATFORM_ORG } from "./logins.js";
import { defaultConfig } from "./store.js";

export async function privilegesApi(b: Record<string, unknown>, d: Deps, log: (note: string) => Promise<void>): Promise<HttpResponse> {
  const config = (await d.store.getConfig(PLATFORM_ORG)) ?? defaultConfig();
  if (b["action"] === "platform-privileges") return json(200, { saved: config.privileges ?? {} });
  if (b["action"] !== "platform-privilege-change") return json(400, { error: "That change is not known." });
  const r = applyPrivilegeAction(config.privileges, b);
  if ("error" in r) return json(400, { error: r.error });
  await d.store.putConfig(PLATFORM_ORG, { ...config, privileges: r.value });
  await log(r.note);
  return json(200, { saved: r.value });
}

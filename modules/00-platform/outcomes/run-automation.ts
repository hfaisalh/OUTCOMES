/**
 * run-automation.ts
 *
 * What it does: runs the automatic work as a whole (DECISIONS 326): the sweep, Assign and Allocate, each only if its setting is on, then notes what was done.
 * Who calls it: the auto-run action (automation.ts) and the scheduled job through handlers.ts. Depends on: handleOutcomes (each step is the same request a person's button makes) and the automatic settings.
 * Data flow: a request, the organisation and who is acting in; the full picture, with a line saying what was done, out.
 *
 * Rule: every step is sent with the same session (or the system's, for the scheduled job), so every change is logged and permission-checked as usual.
 */

import { featureOn } from "../../20-platform/features.js";
import { autoRulesOf } from "../../18-automation/rules.js";
import { handleOutcomes } from "../outcomes-handler.js";
import type { HttpRequest, HttpResponse, Deps } from "../http.js";
import { defaultConfig, setupOf } from "../store.js";

// Does, in order: the sweep (reminders, and moving unanswered gifts), Assign, Allocate, each only if its setting is on, then notes what was done. Each step is the same request a person's button makes, sent with the same session (or the system's, for the scheduled job), so every change is logged and permission-checked as usual. Returns the full picture, like a read.
export async function runAutomation(req: HttpRequest, d: Deps, org: string, who: string): Promise<HttpResponse> {
  const config = (await d.store.getConfig(org)) ?? defaultConfig();
  const rules = autoRulesOf(config.autoRules);
  const anyMove = (setupOf(config).frameworks ?? []).some((f) => f.moveAfterDays !== undefined);
  const post = (body: Record<string, unknown>): Promise<HttpResponse> => handleOutcomes({ method: "POST", query: {}, headers: req.headers, body }, d);
  const did: string[] = [];
  const note = (label: string, r: HttpResponse): void => { const w = (r.body as { warning?: unknown; error?: unknown } | undefined); did.push(r.status === 200 ? `${label}${typeof w?.warning === "string" && w.warning ? `: ${w.warning}` : ""}` : `${label} failed${typeof w?.error === "string" ? `: ${w.error}` : ""}`); };
  if (rules.remind || anyMove) note("Reminders and moves", await post({ action: "auto-sweep" }));
  if (rules.assign) note("Assign", await post({ action: "asg-run" }));
  if (rules.allocate) note("Allocate", await post({ action: "alc-run" }));
  // Rule (DECISIONS 352): with the feature on, the run also makes the messages that are due. It builds them only; nothing is sent.
  if (featureOn(config.features, "outbox")) { const r = await post({ action: "obx-build" }); did.push(r.status === 200 ? `Communications: ${(r.body as { outboxNote?: { message?: string } }).outboxNote?.message ?? "done"}` : "Communications: could not be built"); }
  if (did.length === 0) did.push("Nothing to do: reminders, Assign and Allocate are all off.");
  const text = `${did.join(". ")}.`;
  await post({ action: "auto-note", text });
  const picture = await handleOutcomes({ method: "GET", query: {}, headers: req.headers }, d);
  return { ...picture, body: { ...(picture.body as object), warning: text } };
}

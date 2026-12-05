/**
 * outcomes-handler.ts
 *
 * What it does: the /api/outcomes endpoint (DECISIONS 233). It reads and changes outcomes, projects, partners, the Beneficiary register, enrolments, assignment, confirmation, progress and allocation, and answers every request with the whole picture (one `reply`). This file only checks who is asking, builds the state, hands a change to the action in the table, and saves.
 * Who calls it: api/outcomes.ts, through handlers.ts, and the tests. Depends on: http.ts (the shared pieces), store.ts, and the action files in outcomes/ (one per feature, listed in outcomes/table.ts).
 * Rules: the organisation always comes from the signed session; a read needs to view work orders, a change needs to map frameworks; the rules themselves are the pure functions the demo uses too.
 */

import { diaryView } from "./outcomes/diary.js";
import { sourceOrdersView } from "./outcomes/source-orders.js";
import { distributionsView } from "./outcomes/distributions.js";
import { completionsView } from "./outcomes/completions.js";
import { evidenceView } from "./outcomes/evidence.js";
import { docStoreView } from "./outcomes/doc-store.js";
import { emailHostOf } from "./mailer.js";
import { featureOn } from "../20-platform/features.js";
import { allocatable } from "../04b-commitments/commitments.js";
import { migrateGiftProjects } from "../06-projects/projects.js";
import { perPeriodRule } from "../05-outcomes/outcomes.js";
import { behindByKey } from "../09-allocation/missed-payment.js";
import { handlePartner } from "./partner-handler.js";
import { handleFunder } from "./funder-handler.js";
import { handlePlaces } from "./places-handler.js";
import { handleReport } from "./report-handler.js";
import { json, needEdit, needView, sessionOf, text, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { areaOfAction, canArea, isDeleteAction, withoutHiddenAreas } from "../30-privileges/areas.js";
import { canSeeCosts, keepCosts, withoutCosts } from "../30-privileges/costs.js";
import { superFor } from "./super-handler.js";
import { defaultConfig, setupOf } from "./store.js";
import { writeContext } from "./outcomes/context.js";
import { newState, replier, settleIds } from "./outcomes/state.js";
import { actionFor } from "./outcomes/table.js";
import { MAX_OUTCOMES } from "./outcomes/records.js";
import { seedSampleGifts } from "./outcomes/sample-gifts.js";
import { dashboardOutcomes } from "./dashboard-view.js";
import { historyRead } from "./outcomes/history.js";

export { runAutomation } from "./outcomes/run-automation.js";
export { MAX_OUTCOMES };

// GET /api/outcomes   The outcomes and what is allocated to them.
// POST /api/outcomes  { action, ... }  see outcomes/table.ts for every action.
// Needs permission to map items to change anything. Rule (DECISIONS 61): the server works out the commitments itself from the saved work orders, so a request cannot invent one.
export async function handleOutcomes(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  // Rule (DECISIONS 355): the public report page. A donor opens it from the link in a message, with no staff or partner session, so it is answered before anything that looks for one.
  if (req.query["report"] !== undefined) return handleReport(req, d);
  const write = req.method === "POST";
  if (req.method !== "GET" && !write) return text(404, "Not found.");
  // Rule (DECISIONS 274): place suggestions for the Area pickers, for staff and partners alike.
  if (!write && req.query["places"] !== undefined) return handlePlaces(req, d);
  // Rule (DECISIONS 249): a partner's sign-in gets its own slice from this same address (the host allows only 12 functions), and can do nothing else here.
  if (sessionOf(req, d)?.partner !== undefined) return handlePartner(req, d);
  // Rule (DECISIONS 417): a funder's sign-in gets its own slice from the same address, and can do nothing else here.
  if (sessionOf(req, d)?.funder !== undefined) return handleFunder(req, d);
  // Rule (DECISIONS 379): a dashboard-only account may read, trimmed. It may not change anything or read histories.
  // Rule (DECISIONS 433, 435): a change needs Edit of the area it belongs to, and one that removes a record needs Delete.
  const asked = (req.body as { action?: unknown } | undefined)?.action;
  const a = write ? needEdit(req, d, areaOfAction(asked), isDeleteAction(asked) ? "delete" : "edit") : needView(req, d);
  if ("response" in a) return a.response;
  const org = a.claims.org;
  const dashboardOnly = "dashboardOnly" in a && a.dashboardOnly === true;
  if (dashboardOnly && req.query["history"] !== undefined) return text(403, "Your account sees the Dashboard only.");
  // Rule (DECISIONS 353): the logged changes of a few keys, for the timeline of a gift, a beneficiary or an outcome. Only the keys asked for, cut down to a few facts each.
  if (!write && req.query["history"] !== undefined) return historyRead(d, org, req.query["history"]);
  // Rule (DECISIONS 374): a sandbox makes its own sample gifts first, so the sample setup has items to build from.
  if (write && (req.body as { action?: unknown } | undefined)?.action === "sample-load") await seedSampleGifts(d, org, (await d.store.getConfig(org)) ?? defaultConfig());
  const config = (await d.store.getConfig(org)) ?? defaultConfig();
  // A setup from before projects existed has CRM names on its partners. They become projects, once (DECISIONS 76).
  const migrated = migrateGiftProjects(config.projects ?? [], config.giftProjects ?? []);
  // Rule (DECISIONS 74, 339): how many days each recurring gift is behind on payment, worked out here from the saved work orders, so a request cannot invent it.
  const todayStr = new Date(d.nowMs()).toISOString().slice(0, 10);
  const behind = behindByKey(allocatable(await d.store.listWorkOrders(org), perPeriodRule(setupOf(config).frameworks), todayStr), todayStr);
  const S = newState(config, migrated, new Date(d.nowMs()).toISOString());
  const whole = replier(S, config, behind, todayStr, featureOn(config.features, "outbox") && canArea(a.claims.perms, "communications", "view"), emailHostOf(d, config)); // Rule (DECISIONS 453): the outbox is sent only to a person who may view Donor communications. It holds report links (DECISIONS 352)
  // Rule (DECISIONS 433): a person with no view of Beneficiaries or of Proposals is not sent those records, in the answer to a read or to a change. Its Dashboard then counts none of them.
  const reply: typeof whole = (over) => { const r = whole({ docStore: docStoreView(d, config), diary: diaryView(config), sourceOrders: sourceOrdersView(config), distributions: distributionsView(config), completions: completionsView(config, a.claims.perms), evidence: evidenceView(config), ...over }); /* the document store's settings and whether its key is on the host (DECISIONS 520) */ return dashboardOnly ? r : { ...r, body: withoutCosts(withoutHiddenAreas(r.body as Record<string, unknown>, a.claims.perms), a.claims.perms) }; }; // Rule (DECISIONS 457): partner costs and rates are not sent to a person who may not see them // a dashboard-only account is sent its own trimmed records below

  if (write) {
    const c = writeContext({ req, d, org, a, config, S, behind, todayStr, reply });
    // Rule (DECISIONS 457): a person who cannot see rates cannot change them. Agreement changes are refused, and a partner they save keeps the rates it had.
    if (!canSeeCosts(a.claims.perms)) {
      if (typeof c.b["action"] === "string" && c.b["action"].startsWith("agr-")) return json(403, { error: "Your role does not show partner costs and rates, so it cannot change agreements. Ask your administrator." });
      const save = c.save;
      c.save = (next) => save({ ...next, ...(next.projects ? { projects: keepCosts(config.projects ?? [], next.projects) } : {}) });
    }
    // One action does the change and either answers or carries on to the common save below.
    const answer = await actionFor(c.b["action"])(c);
    if (answer) return answer;
    settleIds(S, config);
    await c.save({ ...config, outcomes: S.outcomes, outcomeAllocations: S.outcomeAllocations, projects: S.projects, giftProjects: S.giftProjects, nodes: S.nodes, graceDays: S.graceDays, payRules: S.payRules, renewalDays: S.renewalDays, releaseLog: S.releaseLog, requireRef: S.requireRef, partnerTypes: S.partnerTypes, partnerFields: S.partnerFields, outcomeTypes: S.outcomeTypes, idCounters: S.idCounters, ...(S.poolTouched ? { beneficiaries: S.beneficiaries, enrolments: S.enrolments } : {}) });
  } else if (settleIds(S, config)) {
    await d.store.putConfig(org, { ...config, outcomes: S.outcomes, outcomeAllocations: S.outcomeAllocations, outcomeTypes: S.outcomeTypes, idCounters: S.idCounters }); // a read that only gives older records their IDs: not one of the logged parts
  }
  // Rule (DECISIONS 436): an organisation is told on every read what was sent to it as a super partner, and the state of its own super partner links.
  const sup = dashboardOnly ? null : await superFor(d, org);
  const full = reply({ ...S.extra, ...(sup && sup.incoming.length > 0 ? { incoming: sup.incoming } : {}), ...(sup && (sup.links.internal || sup.links.funders || sup.links.partners.length > 0 || sup.links.requests.length > 0) ? { links: sup.links } : {}) });
  return dashboardOnly ? { ...full, body: dashboardOutcomes(full.body as Record<string, unknown>) } : full;
}

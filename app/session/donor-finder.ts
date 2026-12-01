/**
 * donor-finder.ts
 *
 * What it does: the state of "find the same donors" on the upload screen and what it does: read the CRM files, match them to the Salesforce files already read, and send the suggestions to Needs attention (DECISIONS 403).
 * Who calls it: app/events/donor-events.ts and app/session/salesforce.ts. Depends on: the pure rules in modules/28-salesforce-import/donor-match.ts, the saved work orders and the outcome change.
 * Data flow: the CRM files are read in this browser; only donor numbers, display names, counts of shared orders and whether each contact detail agrees are saved.
 */

import { parseCsv, toRecords } from "../../modules/01-data-mapping/csv";
import { payRulesOf } from "../../modules/04b-commitments/pay-rules";
import { crmContacts, crmDonorNames, isCrmDonorFile, isOldDonorFile, isSfContactFile, sfContacts } from "../../modules/28-salesforce-import/donor-contacts";
import { findDonorMatches, recogniseCrmOrders } from "../../modules/28-salesforce-import/donor-match";
import { draw } from "../draw/draw";
import { outcomeChange } from "../outcomes/outcome-change";
import type { FinderUi } from "../setup/donor-finder-section";
import { state } from "../state";
import { paint } from "./load-files";
import { reloadLive } from "./live";

export const finderUi: FinderUi = { names: [], problems: [], found: null, busy: "", compared: false };
export const resetFinder = (): void => { Object.assign(finderUi, { names: [], problems: [], found: null, busy: "", compared: false } satisfies FinderUi); };

export async function findDonors(chosen: File[], sfGifts: Record<string, string>[]): Promise<void> {
  resetFinder();
  try {
    finderUi.busy = "Reading the CRM files...";
    draw();
    await paint();
    const parsed = [];
    for (const f of chosen) parsed.push(toRecords(parseCsv((await f.text()).replace(/^﻿/, ""))).records);
    const contactFiles = parsed.filter((p) => isSfContactFile(p) || isCrmDonorFile(p) || isOldDonorFile(p));
    const crm = recogniseCrmOrders(parsed, contactFiles.length);
    const sfDetails = sfContacts(parsed), crmDetails = crmContacts(parsed);
    finderUi.compared = sfDetails.size > 0 && crmDetails.size > 0;
    finderUi.names = chosen.map((f) => f.name);
    finderUi.problems = crm.problems;
    if (crm.crmLines.length === 0) return;
    // Only donors whose saved Salesforce gifts are still under their Salesforce number.
    const wanted = new Set(state.workOrders.filter((w) => w.source === "salesforce" && w.supporterId.startsWith("SF-")).map((w) => w.supporterId.slice(3)));
    const crmNames = new Map([...crmDonorNames(parsed), ...state.workOrders.filter((w) => !w.source).map((w) => [w.supporterId, w.supporterName] as const)]);
    const answered = new Set(state.donorMatches.filter((m) => m.answer).map((m) => m.donorNo));
    finderUi.found = findDonorMatches({ sf: sfGifts, crmLines: crm.crmLines, oldSite: crm.oldSite, wanted, days: payRulesOf(state.payRules).orderDays, crmNames, sfDetails, crmDetails }).filter((m) => !answered.has(m.donorNo));
  } catch (e) {
    finderUi.problems = [`The files could not be read: ${e instanceof Error ? e.message : "unknown error"}`];
  } finally {
    finderUi.busy = "";
    draw();
  }
}

export async function sendDonorMatches(): Promise<void> {
  if (!finderUi.found?.length) return;
  await outcomeChange({ action: "donor-matches-save", matches: finderUi.found });
  const said = state.message;
  await reloadLive();
  state.message = said;
  state.page = "attention";
  resetFinder();
  draw();
}

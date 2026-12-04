/**
 * pickup.ts
 *
 * What it does: one pick-up for one organisation. It reads the CRM feed, creates work orders for
 * lines whose item needs feedback, saves them, holds changes for review, tells the CRM about work
 * that has been delivered or reported, and records what it did.
 * Who calls it: handlers.ts (the scheduled job, and "Run pickup now" on the Settings page).
 * Depends on: store.ts, and the connector (Module 1c) and categories (Module 2) logic.
 *
 * Rules: running it again is safe, because a line already seen never makes a second work order.
 * A failure is recorded in plain English and never loses earlier work. The time of the last good
 * run only moves forward when a run succeeds, so nothing is skipped after a failure.
 */

import { noLongerPaid } from "../01c-crm-connector/no-longer-paid.js";
import { currentFeedConfig, readFeed, summariseIssues } from "../01c-crm-connector/feed.js";
import { cleanSites, otherSitesNote } from "../01c-crm-connector/site-lock.js";
import { buildReportBack, REPORTABLE } from "../01c-crm-connector/report-back.js";
import type { CrmReader, CrmReporter } from "../01c-crm-connector/reader.js";
import { auditFeed, auditRecord } from "../01f-batch-audit/audit.js";
import { planWorkOrders, type ReviewItem, type WorkOrder } from "../01c-crm-connector/work-orders.js";
import { frameworkByItem } from "../02-project-rules/categories.js";
import { markCustomAmounts } from "../04b-commitments/parts.js";
import { collectEmails, mergeEmails } from "../25-report-page/donor-email.js";
import { autoCreateProjects } from "../06-projects/projects.js";
import { keepJoined } from "../04b-commitments/continuation.js";
import { fillChosen, keepChosen } from "../04b-commitments/chosen-benefit.js";
import { repsSeen } from "../34-reps/reps.js";
import { funderPayments } from "./funder-payments.js";
import { setupOf, type OrgConfig, type RunInfo, type Store } from "./store.js";

export interface PickupDeps {
  store: Store;
  reader: CrmReader;
  reporter: CrmReporter;
  nowIso: string;
  reportUrlFor?: (w: WorkOrder) => string; // supplied by the reporting module later. Blank means no report yet
  complete?: boolean; // true when the feed is the whole picture for its dates (an import), so missing lines can be judged. Default: only the first full read
  source?: string; // plain description of where the lines came from, kept with the audit
  newId?: () => string; // id for the audit record
  notes?: string[]; // problems found while converting the files, kept with the audit
}

const blankRun = (at: string, last: string): RunInfo => ({ at, lastSuccessAt: last, ok: false, error: "", rows: 0, created: 0, rerouted: 0, unchanged: 0, skipped: 0, issues: [], reportedSent: 0, reported: {} });

// Rule: review items for lines in this feed replace the old ones for those lines. Others are kept.
export function mergeReview(previous: ReviewItem[], fresh: ReviewItem[], seenKeys: Set<string>): ReviewItem[] {
  return [...previous.filter((r) => !seenKeys.has(r.key) && !fresh.some((f) => f.key === r.key)), ...fresh];
}

/**
 * Rule (DECISIONS 46): a work order's key is its CRM line id. Work orders saved under the older key
 * ("order reference:line id") are moved to the new one, keeping their category, status and everything
 * else, and the review entries that named them follow. Returns the updated lists and the old keys to delete.
 * Safe to run every time: once moved there is nothing left to do.
 */
export function rekeyLegacy(orders: WorkOrder[], review: ReviewItem[]): { orders: WorkOrder[]; review: ReviewItem[]; moved: WorkOrder[]; oldKeys: string[] } {
  const have = new Set(orders.filter((w) => w.key === w.lineId).map((w) => w.key));
  const moved: WorkOrder[] = [];
  const oldKeys: string[] = [];
  const renamed = new Map<string, string>();
  for (const w of orders) {
    if (w.key === w.lineId) continue;
    oldKeys.push(w.key);
    renamed.set(w.key, w.lineId);
    if (!have.has(w.lineId)) {
      have.add(w.lineId);
      moved.push({ ...w, key: w.lineId });
    }
  }
  const kept = orders.filter((w) => w.key === w.lineId);
  return { orders: [...kept, ...moved], review: review.map((r) => (renamed.has(r.key) ? { ...r, key: renamed.get(r.key) as string } : r)), moved, oldKeys };
}

// Rule: when staff sort an item into a category, its unrouted work orders are routed straight away, under the framework that applies to the item.
// Work orders that already have a category are never changed here.
export function rerouteUnrouted(orders: WorkOrder[], config: OrgConfig): WorkOrder[] {
  const setup = setupOf(config);
  const fw = frameworkByItem(setup);
  const out: WorkOrder[] = [];
  for (const w of orders) {
    const cat = config.itemMap[w.itemId] ?? "";
    if (w.status === "unrouted" && cat !== "" && config.categories.some((c) => c.id === cat)) out.push({ ...w, categoryId: cat, status: "ready", ...(w.frameworkId === undefined && fw[w.itemId] ? { frameworkId: fw[w.itemId] as string } : {}) });
  }
  return out;
}

// Rule (DECISIONS 59): a work order made before frameworks existed is given the framework that applies to its item, once. One that has a framework keeps it,
// so changing an item's framework later never moves work already made. Excluded work orders are left alone.
export function backfillFrameworks(orders: WorkOrder[], config: OrgConfig): WorkOrder[] {
  const fw = frameworkByItem(setupOf(config));
  return orders.filter((w) => w.status !== "excluded" && w.frameworkId === undefined && fw[w.itemId] !== undefined).map((w) => ({ ...w, frameworkId: fw[w.itemId] as string }));
}

// Rule (DECISIONS 129): marks the gifts of the CRM's Custom Amount item for manual allocation. Returns only what changed.
export function deriveParts(orders: WorkOrder[], _config: OrgConfig): WorkOrder[] {
  return markCustomAmounts(orders);
}

// Rule (DECISIONS 64): when a person asks for it, every work order is moved to the framework that now applies to its item, so a changed
// category or item framework reaches work already made. Only on request: it is never done by itself. Excluded work orders are left alone.
export function reapplyFrameworks(orders: WorkOrder[], config: OrgConfig): WorkOrder[] {
  const fw = frameworkByItem(setupOf(config));
  return orders.filter((w) => w.status !== "excluded" && fw[w.itemId] !== undefined && w.frameworkId !== fw[w.itemId]).map((w) => ({ ...w, frameworkId: fw[w.itemId] as string }));
}

export const SINCE_OVERLAP_MS = 10 * 60_000;

export async function runPickup(org: string, deps: PickupDeps): Promise<RunInfo> {
  const { store, reader, reporter, nowIso } = deps;
  const before = await store.getRun(org);
  const run = blankRun(nowIso, before?.lastSuccessAt ?? "");
  run.reported = { ...(before?.reported ?? {}) };
  try {
    const config = await store.getConfig(org);
    if (!config) throw new Error("This organisation has no setup yet.");

    // Read. With no earlier good run the whole feed is read, so lines missing from it can be spotted.
    // Rule (DECISIONS 472): the next read asks from ten minutes BEFORE the last good one, so a gift saved in the CRM while that read ran, or a small
    // difference between the two servers' clocks, never loses a line. A line that comes twice is the same line (its line ID), so nothing is doubled.
    const since = before?.lastSuccessAt ? new Date(Date.parse(before.lastSuccessAt) - SINCE_OVERLAP_MS).toISOString() : undefined;
    const rows = await reader.readFeed(since);
    // Rule (DECISIONS 500): the organisation's site lock goes with the feed's settings, so every route (API, files, sample) is held to it.
    const sites = cleanSites(config.orgProfile?.sites);
    const feed = readFeed(rows, { ...currentFeedConfig(config.feed), sites });
    run.rows = rows.length;
    run.skipped = feed.skipped.length;
    run.issues = summariseIssues(feed.issues);
    const others = otherSitesNote(sites, rows.map((r) => (r["site"] ?? "").trim().toUpperCase()));
    if (others !== "") run.issues.push(others);

    // Plan and save.
    let existing = await store.listWorkOrders(org);
    if (existing.some((w) => w.key !== w.lineId)) {
      const moved = rekeyLegacy(existing, await store.getReview(org));
      await store.saveWorkOrders(org, moved.moved);
      await store.deleteWorkOrders(org, moved.oldKeys);
      await store.putReview(org, moved.review);
      existing = moved.orders;
      run.reported = {}; // report-back statuses were kept under the old keys, so the CRM is told once more
    }
    const complete = deps.complete ?? since === undefined;
    // Batch audit (DECISIONS 21, 43): compare this import with what is saved and keep the report. It changes nothing.
    feed.lines = keepChosen(keepJoined(feed.lines, existing), existing); // Rule (DECISIONS 383): a plan a person joined to an earlier one stays joined
    // Rule (DECISIONS 505): a gift on a funder's own price list is a funder payment. It leaves the ordinary route here and waits to be counted on a proposal.
    const funded = funderPayments(config, feed.lines, existing, nowIso);
    feed.lines = funded.lines;
    const audit = auditFeed(feed.lines, existing, { complete });
    await store.addAudit(org, auditRecord(deps.newId?.() ?? nowIso, nowIso, deps.source ?? (since === undefined ? "Full read of the CRM" : "Pick-up since the last one"), feed.lines.length, complete, audit, deps.notes));
    const plan = planWorkOrders(feed.lines, existing, { categoryByItem: config.itemMap, frameworkByItem: frameworkByItem(setupOf(config)), usesFrameworks: config.usesFrameworks, feedIsComplete: complete, coverage: audit.coverage });
    await store.saveWorkOrders(org, [...plan.created, ...funded.noteMoves(plan.updated), ...plan.rerouted]);
    // Rule (DECISIONS 384): a new payment of a plan with a benefit chosen by hand takes the same one.
    const chosen = fillChosen(await store.listWorkOrders(org));
    if (chosen.length > 0) await store.saveWorkOrders(org, chosen);
    // Parts from the price of one part, for new work orders (DECISIONS 113).
    const parted = deriveParts(await store.listWorkOrders(org), config);
    if (parted.length > 0) await store.saveWorkOrders(org, parted);
    run.created = plan.created.length;
    run.rerouted = plan.rerouted.length;
    run.unchanged = plan.unchanged.length;
    // Rule (DECISIONS 477): a gift held here that came again refunded, cancelled, deleted or replaced is put in front of a person.
    await store.putReview(org, mergeReview(await store.getReview(org), [...plan.review, ...funded.review, ...noLongerPaid(feed.skipped, existing)], new Set(feed.lines.map((l) => l.lineId))));

    // Rule (DECISIONS 155): a gift that carries a project creates that project, the way an item appears with its first gift.
    const all = await store.listWorkOrders(org);
    const made = autoCreateProjects(config.giftProjects ?? [], all);
    // Rule (DECISIONS 355): a donor's email is kept only when the organisation chose to keep it. With the setting off this line is never reached for the addresses, so an address in the feed is dropped and never stored.
    const emails = (config.outbox as { settings?: { keepDonorEmail?: boolean } } | undefined)?.settings?.keepDonorEmail === true ? mergeEmails(config.donorEmails, collectEmails(rows, feed.lines)) : undefined;
    // Rule (DECISIONS 504): a rep named on a gift, by contact ID, is added to the register as Trusted. A gift with no rep adds nothing.
    const reps = repsSeen(config.reps, feed.lines, nowIso.slice(0, 10));
    if (made.added.length > 0 || emails?.changed || reps.changed || funded.proposals) await store.putConfig(org, { ...config, ...(funded.proposals ? { proposals: funded.proposals } : {}), ...(made.added.length > 0 ? { giftProjects: made.projects } : {}), ...(emails?.changed ? { donorEmails: emails.value } : {}), ...(reps.changed ? { reps: reps.reps } : {}) });

    // Report back: only work orders whose status the CRM has not heard yet.
    const due = all.filter((w) => REPORTABLE.includes(w.status) && run.reported[w.key] !== w.status);
    const back = buildReportBack(due.map((w) => ({ workOrder: w, reportUrl: deps.reportUrlFor?.(w) ?? "" })), nowIso);
    run.issues.push(...back.problems);
    await reporter.send(back.items);
    for (const item of back.items) run.reported[item.workOrderKey] = item.status;
    run.reportedSent = back.items.length;

    run.ok = true;
    run.lastSuccessAt = nowIso;
  } catch (e) {
    run.error = e instanceof Error ? e.message : "The pick-up failed.";
  }
  await store.putRun(org, run);
  return run;
}

/**
 * stalled.ts
 *
 * What it does: finds the stalled gifts: recurring plans whose payment is late by more than the grace days (DECISIONS 394, 399). A stalled gift is left out of assignment; allocation already asks no place for a gift that is behind.
 * Who calls it: assignment (modules/08-assignment) when an organisation has switched it on, and the reminders (modules/23-outbox). Depends on: the commitments and the overdue days of missed-payment.ts. Pure: no database, no screen.
 * Data flow: work orders, today and the grace days in; the assignment keys that are late, or stalled, out.
 *
 * Rules:
 * - Rule: lateness is counted from the plan's next due date. A paused, cancelled or finished plan, and a one-off, is never late.
 * - Rule: it counts for every recurring plan, whatever its workflow: a pump paid by the month stalls as a sponsorship does.
 * - Rule: stalled is late by more than the grace days. A payment that arrives ends it.
 */

import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { buildCommitments } from "../04b-commitments/commitments.js";
import { behindByKey } from "./missed-payment.js";

// The days late of every recurring plan that is late, by assignment key ("sub:" and the plan).
export const lateness = (workOrders: WorkOrder[], today: string): Record<string, number> => behindByKey(buildCommitments(workOrders).commitments, today);

export const stalledGifts = (workOrders: WorkOrder[], today: string, graceDays: number): Set<string> =>
  new Set(Object.entries(lateness(workOrders, today)).filter(([, days]) => days > graceDays).map(([key]) => key));

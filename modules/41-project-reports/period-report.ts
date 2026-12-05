/**
 * period-report.ts
 *
 * What it does: the period report of a project (a PPR, DECISIONS 532): for one month, the work that came in, how the work stands, what was distributed and where, the updates of the month, and what is being waited for.
 * Who calls it: the Reports tab (app/projects/reports-tab.ts) and the tests. Depends on: report.ts, the diary and distribution rules, and the project standing. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: the period is a calendar month, both end days included. "To date" means up to the end of the period, so a report for a past month reads the same whenever it is made.
 * - Rule: the standing is as at the last day of the period, or today when the period has not ended.
 * - Rule: a wait is "open" in the report when it began on or before the period's end and had not ended by then.
 * - Rule: an excluded payment is left out of every count.
 */

import { daysBetween, projectStanding } from "../38-diary/standing.js";
import { inPeriod, reachedWords, totalsOf } from "../40-distributions/distributions.js";
import { day, moneyWords, byCurrency, money, monthSpan, num, type Report, type ReportInput, type ReportSection, type ReportTable } from "./report.js";

export function periodReport(input: ReportInput, month: string): Report {
  const span = monthSpan(month), asAt = input.today < span.to ? input.today : span.to;
  const p = input.project, standing = projectStanding(p, asAt);
  const work = input.work.filter((w) => !w.excluded && w.paidDate <= span.to), came = work.filter((w) => w.paidDate >= span.from);

  // --- Summary ---
  const summary: ReportSection = { heading: "Summary", facts: [["Project", p.name], ["Period", span.label], ...(p.place ? [["Place", p.place] as [string, string]] : []), ...(p.lead ? [["Lead", p.lead] as [string, string]] : []),
    ["Standing", standing.id === "none" ? "No dates set" : `${standing.label}${standing.days > 0 ? ` by ${standing.days} day${standing.days === 1 ? "" : "s"}` : ""}`], ...(input.paidBy ? [["Paid by", input.paidBy] as [string, string]] : [])] };

  // --- Work that came in ---
  const items = new Map<string, { orders: number; units: number }>();
  for (const w of came) { const x = items.get(w.itemName) ?? { orders: 0, units: 0 }; items.set(w.itemName, { orders: x.orders + 1, units: x.units + w.quantity }); }
  const cameTable: ReportTable = { head: ["Item", "Work orders", "Units"], numeric: [1, 2], rows: [...items].sort((a, b) => b[1].units - a[1].units || a[0].localeCompare(b[0])).map(([name, x]) => [name, num(x.orders), num(x.units)]) };
  const value = moneyWords(byCurrency(came.map((w) => ({ value: w.lineTotal, currency: w.currency }))));
  const received: ReportSection = came.length ? { heading: "Work received in the period", facts: [["Work orders", num(came.length)], ...(value ? [["Value, for reference", value] as [string, string]] : [])], tables: [cameTable] } : { heading: "Work received in the period", none: "No new work in this period." };

  // --- How the work stands ---
  const delivered = work.filter((w) => w.delivered).length, complete = work.filter((w) => w.complete).length;
  const progress: ReportSection = work.length ? { heading: "Progress to date", facts: [["Work orders in all", num(work.length)], ["Delivered", num(delivered)], ["Completed and reported", num(complete)], ["Still in work", num(work.length - delivered)]] } : { heading: "Progress to date", none: "No work orders yet." };

  // --- Distributions ---
  const toDate = totalsOf(inPeriod(input.events, "", span.to)), now = totalsOf(inPeriod(input.events, span.from, span.to));
  const soFar = new Map(toDate.byItem.map((c) => [c.what.toLowerCase(), c.number]));
  const given: ReportSection = now.events ? { heading: "Distributions in the period", facts: [["Distributions", num(now.events)], ["Places", num(now.places)], ["Reached", reachedWords(now) || "Not counted"], ["Reached to date", reachedWords(toDate) || "Not counted"]],
    tables: [...(now.byItem.length ? [{ head: ["Given", "In the period", "To date"], numeric: [1, 2], rows: now.byItem.map((c) => [c.what, num(c.number), num(soFar.get(c.what.toLowerCase()) ?? c.number)]) }] : []),
      { head: ["Place", "Distributions", "People", "Households"], numeric: [1, 2, 3], rows: now.byPlace.map((x) => [x.place, num(x.events), num(x.people), num(x.households)]) }] }
    : { heading: "Distributions in the period", none: toDate.events ? `None in this period. To date: ${num(toDate.events)} distribution${toDate.events === 1 ? "" : "s"}, ${reachedWords(toDate) || "nobody counted"}.` : "None recorded." };

  // --- Updates and waits ---
  const mine = input.entries.filter((e) => e.date >= span.from && e.date <= span.to).sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
  const updates: ReportSection = mine.length ? { heading: "Updates in the period", lines: mine.map((e) => `${day(e.date)}: ${e.text}${e.waitingFor ? ` (waiting for ${e.waitingFor})` : ""}`) } : { heading: "Updates in the period", none: "No updates were recorded in this period." };
  const open = input.entries.filter((e) => e.waitingFor && e.date <= span.to && (!e.clearedAt || e.clearedAt > span.to)).sort((a, b) => a.date.localeCompare(b.date));
  const ended = input.entries.filter((e) => e.waitingFor && e.clearedAt && e.clearedAt >= span.from && e.clearedAt <= span.to);
  const waits: ReportSection = open.length || ended.length ? { heading: "Waiting for", lines: [...open.map((e) => `${e.waitingFor}, since ${day(e.date)} (${Math.max(0, daysBetween(e.date, asAt))} days)`), ...ended.map((e) => `Ended: ${e.waitingFor}, after ${Math.max(0, daysBetween(e.date, e.clearedAt ?? e.date))} days, on ${day(e.clearedAt ?? "")}`)] } : { heading: "Waiting for", none: "Nothing is waited for." };

  // --- Source orders ---
  const orders = input.orders.filter((o) => o.day >= span.from && o.day <= span.to);
  const sourced: ReportSection[] = orders.length ? [{ heading: "Source orders approved in the period", tables: [{ head: ["Order", "Source", "Approved", "Value"], numeric: [3], rows: orders.map((o) => [`${o.name} (${o.id})`, o.sourceName, day(o.day), money(o.value, o.currency)]) }] }] : [];

  return { kind: "period", title: `${p.name}: progress report, ${span.label}`, subtitle: `${input.orgName ? `${input.orgName}. ` : ""}Made on ${day(input.today)}.`, sections: [summary, received, progress, given, updates, waits, ...sourced] };
}

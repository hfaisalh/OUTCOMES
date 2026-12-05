/**
 * completion-report.ts
 *
 * What it does: the completion report of a project (a PCR, DECISIONS 532): its planned and actual dates and how it ended, everything delivered, the money approved against the actual cost and what remains, the evidence, and anything still open. Also keeps the one figure a person types: the actual cost.
 * Who calls it: the Reports tab (app/projects/reports-tab.ts), the server (modules/00-platform/outcomes/completions.ts) for pcr-save, and the tests. Depends on: report.ts, the distribution rules and the project standing. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: "approved" is what the work orders were approved at: the value of the project's work orders, by currency. Money is for reference: nothing is moved or held here.
 * - Rule: the actual cost is the partner's or the finance team's own figure, typed by a person with who typed it and when. What remains is approved less actual, in the same currency only.
 * - Rule: a completion report can be read before the project has finished; it then says plainly that it has not.
 */

import { daysBetween, projectStanding } from "../38-diary/standing.js";
import { reachedWords, totalsOf } from "../40-distributions/distributions.js";
import { byCurrency, day, money, moneyWords, num, type Report, type ReportInput, type ReportSection } from "./report.js";

// --- The actual cost, typed by a person ---
export interface Completion { actual: number; currency: string; note: string; by: string; at: string }
export type Completions = Record<string, Completion>; // by project id
export type Saved = { value: Completions; message: string } | { error: string };

export function saveCompletion(all: Completions, b: Record<string, unknown>, by: string, at: string, projectIds: ReadonlySet<string>): Saved {
  const projectId = typeof b["projectId"] === "string" ? b["projectId"] : "";
  if (!projectIds.has(projectId)) return { error: "That project was not found." };
  const actual = Number(b["actual"]), currency = (typeof b["currency"] === "string" ? b["currency"] : "").trim().toUpperCase();
  const note = (typeof b["note"] === "string" ? b["note"] : "").replace(/\s+/g, " ").trim().slice(0, 500);
  if (b["actual"] === "" || b["actual"] === undefined || !Number.isFinite(actual) || actual < 0) return { error: "Give the actual cost as a number, 0 or more." };
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "Give the currency as three letters, such as PKR." };
  return { value: { ...all, [projectId]: { actual: Math.round(actual * 100) / 100, currency, note, by, at } }, message: "Actual cost saved." };
}

// --- The report ---
export function completionReport(input: ReportInput, completion?: Completion): Report {
  const p = input.project, standing = projectStanding(p, input.today), finished = !!p.actualEnd;
  const work = input.work.filter((w) => !w.excluded), delivered = work.filter((w) => w.delivered).length, complete = work.filter((w) => w.complete).length;
  const result = !finished ? "Not finished yet" : `${standing.label}${standing.days > 0 ? ` by ${standing.days} day${standing.days === 1 ? "" : "s"}` : ""}`;
  const took = p.start && p.actualEnd ? `${Math.max(0, daysBetween(p.start, p.actualEnd)) + 1} days` : "";

  const summary: ReportSection = { heading: "Summary", facts: [["Project", p.name], ...(p.place ? [["Place", p.place] as [string, string]] : []), ...(p.lead ? [["Lead", p.lead] as [string, string]] : []),
    ["Start", p.start ? day(p.start) : "Not set"], ["Planned end", p.plannedEnd ? day(p.plannedEnd) : "Not set"], ["Finished", p.actualEnd ? day(p.actualEnd) : "Not yet"], ["Result", result], ...(took ? [["Time taken", took] as [string, string]] : []), ...(input.paidBy ? [["Paid by", input.paidBy] as [string, string]] : [])] };

  // --- What was delivered ---
  const t = totalsOf(input.events);
  const items = new Map<string, number>();
  for (const w of work) items.set(w.itemName, (items.get(w.itemName) ?? 0) + w.quantity);
  const deliveredSection: ReportSection = work.length || t.events ? { heading: "What was delivered", facts: [["Work orders", num(work.length)], ["Delivered", num(delivered)], ["Completed and reported", num(complete)], ...(t.events ? [["Distributions", `${num(t.events)} at ${num(t.places)} place${t.places === 1 ? "" : "s"}`] as [string, string], ["Reached", reachedWords(t) || "Not counted"] as [string, string]] : [])],
    tables: [...(items.size ? [{ head: ["Item ordered", "Units"], numeric: [1], rows: [...items].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([n, u]) => [n, num(u)]) }] : []), ...(t.byItem.length ? [{ head: ["Given out", "Number"], numeric: [1], rows: t.byItem.map((c) => [c.what, num(c.number)]) }] : []),
      ...(t.byPlace.length ? [{ head: ["Place", "Distributions", "People", "Households"], numeric: [1, 2, 3], rows: t.byPlace.map((x) => [x.place, num(x.events), num(x.people), num(x.households)]) }] : [])] }
    : { heading: "What was delivered", none: "Nothing is recorded yet." };

  // --- Money, for reference ---
  const approved = byCurrency(work.map((w) => ({ value: w.lineTotal, currency: w.currency })));
  const sameCurrency = completion ? approved.find((a) => a.currency === completion.currency) : undefined;
  const facts: [string, string][] = [["Approved", approved.length ? moneyWords(approved) : "No value recorded"]];
  if (completion) {
    facts.push(["Actual cost", money(completion.actual, completion.currency)]);
    if (sameCurrency) { const left = Math.round((sameCurrency.value - completion.actual) * 100) / 100; facts.push([left >= 0 ? "Remaining" : "Over the approved amount", money(Math.abs(left), completion.currency)]); }
    else if (approved.length) facts.push(["Remaining", "Not worked out: the actual cost is in another currency"]);
    if (completion.note) facts.push(["Note", completion.note]);
    facts.push(["Figure given by", `${completion.by}, ${day(completion.at)}`]);
  } else facts.push(["Actual cost", "Not given yet"]);
  const moneySection: ReportSection = { heading: "Money, for reference", facts };

  // --- Evidence ---
  const links = [...input.events.filter((e) => e.link).map((e) => ({ date: e.date, what: `Distribution at ${e.place}`, link: e.link as string })), ...input.entries.filter((e) => e.link).map((e) => ({ date: e.date, what: "Update", link: e.link as string }))].sort((a, b) => a.date.localeCompare(b.date));
  const list = input.evidence, checklist: [string, string][] = list ? [["Checklist", list.words], ...(list.in.length ? [["In", list.in.join(", ")] as [string, string]] : []), ...(list.owed.length ? [["Owed", list.owed.join(", ")] as [string, string]] : []), ...(list.na.length ? [["Not needed", list.na.join(", ")] as [string, string]] : [])] : [];
  const evidence: ReportSection = { heading: "Evidence", ...(checklist.length ? { facts: checklist } : {}), ...(links.length ? { lines: links.map((l) => `${day(l.date)}, ${l.what}: ${l.link}`) } : { none: "No link to evidence is recorded. Add one on an update or a distribution." }) };

  // --- Still open ---
  const waits = input.entries.filter((e) => e.waitingFor && !e.clearedAt);
  const openLines = [...(work.length - complete > 0 ? [`${num(work.length - complete)} work order${work.length - complete === 1 ? "" : "s"} not yet completed and reported`] : []), ...(list?.owed.length ? [`Evidence owed: ${list.owed.join(", ")}`] : []), ...waits.map((e) => `Waiting for ${e.waitingFor}, since ${day(e.date)}`), ...(finished ? [] : ["The project has no finished date yet"])];
  const open: ReportSection = openLines.length ? { heading: "Still open", lines: openLines } : { heading: "Still open", none: "Nothing is open." };

  return { kind: "completion", title: `${p.name}: completion report`, subtitle: `${input.orgName ? `${input.orgName}. ` : ""}Made on ${day(input.today)}.`, sections: [summary, deliveredSection, moneySection, evidence, open] };
}

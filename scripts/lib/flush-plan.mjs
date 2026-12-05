/**
 * flush-plan.mjs
 *
 * What it does: the rules of a flush (DECISIONS 361): which database tables of an organisation are emptied, and which parts of its saved setup are kept and which are cleared. A part of the setup that is in neither list stops the flush, so a new setting added later is never kept or deleted by accident.
 * Who calls it: scripts/db-flush-org.mjs and the test modules/21-standards/flush-plan.test.ts. Depends on: nothing. Pure: no database, no files.
 * Data flow: a saved setup in; the setup after the flush, what was cleared and anything unknown out.
 *
 * Rules:
 * - Rule: the setup (workflows, benefits, rules, outcome types, templates, features, logins and the CRM connection) is kept. Records, partners, projects, outcomes, history, counters, messages and kept donor emails are cleared.
 * - Rule: the communications outbox keeps its addresses, senders and rules and loses its messages.
 */

// The tables with one row or more for each record of an organisation, and the order they are emptied in.
export const CLEAR_TABLES = ["work_orders", "review", "runs", "audits", "triage", "change_log", "beneficiaries", "enrolments", "assignments", "allocations", "stock", "confirmations", "progress"];

// Every key of the saved setup (OrgConfig in modules/00-platform/store.ts) is in exactly one of these lists.
export const KEEP_KEYS = [
  "version", "categories", "itemMap", "frameworks", "itemFramework", "itemCatalogue", "sfChoices", "payRules", "kindFeatures", "orgName", "orgProfile", "reps", "qaMarks", "governance", "docStore", "orgKind", "orgRelation", "features", "autoRules", "itemTimelines", "itemUnits", "itemKinds", "itemIcons",
  "allocationSteps", "outcomeTypes", "partnerTypes", "partnerFields", "requireRef", "allocationPrefix", "templates", "email", "renewalDays", "graceDays", "logins", "usesFrameworks", "feed", "crm",
  "privileges", // what each role holds (DECISIONS 428): a setting, kept
  "links", // the super partner links, kept in the platform's place only (DECISIONS 436)
  "bufferMonths", // an older number setting that no code reads now: kept, since it is a setting and not a record
];
export const CLEAR_KEYS = ["donorMatches", 
  "outcomes", "outcomeAllocations", "giftProjects", "projects", "nodes", "allocations", "assignments", "progress", "confirmations", "enrolments", "beneficiaries", "idCounters", "partnerCosts",
  "partnerMessages", "priorityGifts", "releaseLog", "releaseHolds", "autoLast", "donorEmails", "locations", "agreements", "proposals", "diary", "sourceOrders", "distributions", "completions", "evidence",
];

const count = (v) => (Array.isArray(v) ? v.length : v && typeof v === "object" ? (Array.isArray(v.records) ? v.records.length : Object.keys(v).length) : 1);

export function flushedConfig(config) {
  const known = new Set([...KEEP_KEYS, ...CLEAR_KEYS, "outbox"]);
  const unknown = Object.keys(config).filter((k) => !known.has(k));
  const next = {};
  const cleared = [];
  for (const [k, v] of Object.entries(config)) {
    if (KEEP_KEYS.includes(k)) next[k] = v;
    else if (CLEAR_KEYS.includes(k)) cleared.push({ key: k, count: count(v) });
  }
  if (config.outbox) {
    const o = config.outbox;
    next.outbox = { ...o, records: [] };
    cleared.push({ key: "outbox (messages)", count: count(o.records ?? []) });
  }
  return { config: next, cleared: cleared.filter((c) => c.count > 0), unknown };
}

// Two values are the same whatever order their keys were written in.
export const stable = (v) => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));

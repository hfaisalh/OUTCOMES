/**
 * build.ts
 *
 * What it does: puts a timeline together (DECISIONS 353): the events from the records, the change log merged in (who made each step, what was taken back), the messages, anything the caller adds, then sorted newest first with the plain notes about what the timeline cannot show.
 * Who calls it: timeline.ts. Depends on: records.ts, log.ts, communications.ts, scopes.ts, plain.ts and types.ts. Pure.
 * Data flow: the state, a scope, who is asking and any extra events in; a Timeline out.
 *
 * Rules:
 * - Rule: never invent. When the change log is not there (the demo) the timeline says so and shows only what the records hold. When some steps have no name, one plain line says how many.
 * - Rule: a partner is given assignment, its own answer, allocation (and its end), the delivery phases, review and a rejection with its reason, and nothing else. The filter is applied here as well as in what the caller hands in.
 * - Rule: newest first. Within one moment, the later stage of the journey is listed first.
 */

import { communicationEvents } from "./communications.js";
import { mergeLog } from "./log.js";
import { eventsFromRecords, type Pieces } from "./records.js";
import type { Scope } from "./scopes.js";
import { STAGES, type Audience, type Timeline, type TimelineEvent, type TimelineState } from "./types.js";

const PARTNER_SEES = new Set(["assignment", "confirmation", "allocation", "delivery", "review", "release", "register"]); // register: its own beneficiary being registered and enrolled (DECISIONS 354)
const order = (e: TimelineEvent): number => STAGES.findIndex((x) => x.id === e.stage);

export interface Asking { audience: Audience; partnerId?: string; extras?: TimelineEvent[] }

export function buildTimeline(s: TimelineState, scope: Scope, ask: Asking): Timeline {
  const staff = ask.audience === "staff";
  const mine = (partnerId: string): boolean => ask.partnerId === undefined || partnerId === ask.partnerId;
  const assignments = s.assignments.filter((a) => scope.giftKeys.has(a.key) && mine(a.partnerId));
  const batches = new Set(assignments.filter((a) => a.batch !== undefined).map((a) => `${a.partnerId}|${a.batch}`));
  const now: Pieces = {
    assignments,
    confirmations: s.confirmations.filter((c) => scope.giftKeys.has(c.key) && mine(c.partnerId)),
    progress: s.progress.filter((p) => scope.giftKeys.has(p.key) || batches.has(p.key)),
    allocations: s.allocations.filter(scope.allocationWanted),
    enrolments: s.enrolments.filter((e) => scope.enrolmentIds.has(e.id)),
  };
  const merged = staff ? mergeLog(s, now, scope.logWanted) : { pieces: now, whoOf: () => "", removals: [] as TimelineEvent[], gone: new Set<string>() };
  const fromRecords = eventsFromRecords(s, merged.pieces, { audience: ask.audience, whoOf: merged.whoOf, scope: scope.kind })
    .map((e) => (merged.gone.has(e.id.replace(/^alc-end:/, "")) ? { ...e, source: "log" as const } : e));
  const reg = scope.kind === "beneficiary" ? s.beneficiaries.find((b) => b.id === scope.id)?.registeredOn : undefined;
  const registered: TimelineEvent[] = reg ? [{ id: `reg:${scope.id}`, at: reg, who: "", stage: "register", text: "Registered", status: "", tone: "info", source: "record" }] : [];
  const all = [...fromRecords, ...merged.removals, ...registered, ...(staff ? communicationEvents(s, scope.giftKeys, scope.kind) : []), ...(ask.extras ?? [])];
  const seen = new Set<string>();
  // Rule (DECISIONS 354): a partner is given no link, because a link opens a staff screen.
  const events = all.filter((e) => (staff || PARTNER_SEES.has(e.stage)) && !seen.has(e.id) && !!seen.add(e.id))
    .map((e) => { if (staff || !e.link) return e; const { link: _gone, ...rest } = e; return rest; })
    .sort((x, y) => y.at.localeCompare(x.at) || order(y) - order(x) || x.id.localeCompare(y.id));
  return { events, notes: staff ? notesFor(s, events) : [] };
}

// Plain lines about what the timeline cannot show.
function notesFor(s: TimelineState, events: TimelineEvent[]): string[] {
  if (s.changes === undefined) return ["The change log is not kept here, so who took a step is shown only where the record itself holds a name."];
  const unnamed = events.filter((e) => e.source === "record" && e.who === "" && ["assignment", "allocation"].includes(e.stage)).length;
  return unnamed > 0 ? [`${unnamed} step${unnamed === 1 ? " was" : "s were"} not logged when taken, so who made ${unnamed === 1 ? "it" : "them"} is not shown. The day is from the record.`] : [];
}

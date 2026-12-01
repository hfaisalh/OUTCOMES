/**
 * build.ts
 *
 * What it does: finds what the engine says is due to tell a donor (DECISIONS 352) and makes one instruction for each: a progress report when a gift's next step is its report, a reminder while payments are behind within the grace days, a notice when a place was released, an invitation when a plan completed and its renewal days run, a feedback request when work completes or a gift stops, and an invitation to continue after feedback. It uses the existing rules and decides nothing new about the work.
 * Who calls it: the server (the obx-build request and the daily run), the demo and the tests. Depends on: facts.ts and values.ts, the templates module (which template a workflow uses, how a template is merged) and types.ts. Pure: the only outside thing it needs, a way to make a token, is passed in.
 * Data flow: the records of the organisation, today, the template library, the settings and the instructions already made in; the new instructions, and what could not be made and why, out.
 *
 * Rules:
 * - Rule: an instruction's ID is made from its kind, the gift and the round or day, so building twice never makes a second one, and one that is already in the outbox is never made again, whatever its status.
 * - Rule: an event that already happened (a release, a completion, feedback) is told about only within the lookback days (30), so switching the feature on never sends a donor news from long ago.
 * - Rule (DECISIONS 339): the reminder is for a gift behind on payment and still within its grace days. After the grace days the place is released and the released notice takes over.
 * - Rule: the template is the one the gift's workflow uses for that slot (a chosen one, else its default). The released notice, renewal invitation and invitation to continue come from their starter templates in the library. Where the library has no such template the instruction is not made and the reason is given, so a gap is never silent.
 * - Rule: a donor hears at most one of each thing: a gift's one report in a round, one feedback request, one invitation to continue.
 */

import { resolveTemplates } from "../22-templates/resolve.js";
import type { ReportField } from "../22-templates/fields.js";
import { renderTemplate } from "../22-templates/render.js";
import type { Template } from "../22-templates/templates.js";
import { knownOf } from "../22-templates/validate.js";
import { gatherFacts, type GatherInput, type GiftFacts } from "./facts.js";
import { lateGifts } from "./every-gift.js";
import { emptyAccess, type Protection } from "../25-report-page/types.js";
import { KINDS, type Instruction, type Kind, type Settings } from "./types.js";
import { addDays, mergeFor } from "./values.js";

export const LOOKBACK_DAYS = 30;

export interface BuildInput extends GatherInput {
  library: Template[];
  settings: Settings;
  graceDays: number;
  renewalDays: number;
  nowIso: string;
  newToken: () => string;
  org?: string; // the organisation id, written into the report link so the page finds its organisation (DECISIONS 355). Absent: the older link with no organisation
  newPassword?: () => string; // makes the password of a report. Absent: no password
  protection?: Protection; // how the report page is protected; a password goes in the message only at "password"
  extras?: ReportField[]; // the beneficiary details switched on "In the donor report", so a template using them is not refused
  lookbackDays?: number;
  everyGift?: boolean; // a reminder for every late gift, with or without a partner (DECISIONS 399)
}
export interface Skipped { kind: Kind; giftKey: string; why: string }

interface Event { kind: Kind; id: string; sendDate: string; round?: number; template: Template | undefined; missing: string }

const between = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

// --- What is due for one gift ---
function eventsOf(f: GiftFacts, a: BuildInput): Event[] {
  const today = a.today, look = a.lookbackDays ?? LOOKBACK_DAYS, out: Event[] = [];
  const picks = f.workflow ? resolveTemplates(f.workflow, a.library, f.type) : undefined;
  const starter = (kind: Kind): { template: Template | undefined; missing: string } => {
    const key = KINDS.find((k) => k.id === kind)?.starter ?? "";
    const template = a.library.find((t) => t.starter === key);
    return { template, missing: template ? "" : "The starter template for this is not in your templates. Load the full set on the Templates page." };
  };
  const slot = (s: "report" | "reminder" | "feedback"): { template: Template | undefined; missing: string } => ({ template: picks?.[s].template ?? undefined, missing: picks ? picks[s].note : "The gift has no workflow." });
  const p = f.progress;
  // A progress report: the next step is Report, and for a repeating report its day has come.
  if (p.allocated && p.next?.id === "report" && (p.next.due === "" || p.next.due <= today)) out.push({ kind: "report", id: `report:${f.key}:${p.round ?? 1}`, sendDate: p.next.due === "" ? today : p.next.due, round: p.round ?? 1, ...slot("report") });
  // A reminder while behind and within the grace days.
  if (f.behindDays > 0 && f.behindDays <= a.graceDays && f.workflow?.instalment === "per_period") out.push({ kind: "reminder", id: `reminder:${f.key}:${addDays(today, -f.behindDays)}`, sendDate: today, ...slot("reminder") });
  // What already happened, told only while it is recent.
  if (f.releasedOn !== "" && between(f.releasedOn, today) <= look) out.push({ kind: "released", id: `released:${f.key}:${f.releasedOn}`, sendDate: f.releasedOn, ...starter("released") });
  if (f.planCompletedOn !== "" && between(f.planCompletedOn, today) <= look && between(f.planCompletedOn, today) <= a.renewalDays) out.push({ kind: "renewal", id: `renewal:${f.key}:${f.planCompletedOn}`, sendDate: f.planCompletedOn, ...starter("renewal") });
  const ended = f.completedOn || (f.living ? f.stoppedOn : "");
  if (f.asksFeedback && ended !== "" && f.feedbackOn === "" && between(ended, today) <= look) out.push({ kind: "feedback", id: `feedback:${f.key}`, sendDate: ended, ...slot("feedback") });
  if (f.asksFeedback && f.feedbackOn !== "" && between(f.feedbackOn, today) <= look) out.push({ kind: "continue", id: `continue:${f.key}`, sendDate: f.feedbackOn, ...starter("continue") });
  return out;
}

// The reminder of a late gift: the one its workflow chose, else the standard missed payment reminder (DECISIONS 399).
function plainReminder(f: GiftFacts, a: BuildInput): { template: Template | undefined; missing: string } {
  const chosen = f.workflow ? resolveTemplates(f.workflow, a.library, f.type).reminder.template : null;
  const template = chosen ?? a.library.find((t) => t.starter === "missed-payment");
  return { template, missing: template ? "" : "The missed payment reminder is not in your templates. Load the full set on the Templates page." };
}

// --- Build ---
export function buildInstructions(a: BuildInput, existing: Instruction[]): { fresh: Instruction[]; skipped: Skipped[] } {
  const have = new Set(existing.map((i) => i.id));
  const known = knownOf(a.extras ?? []);
  const fresh: Instruction[] = [], skipped: Skipped[] = [];
  const facts = gatherFacts(a);
  // Rule (DECISIONS 399): with the switch on, a late gift with no partner, or whose workflow does not remind, is reminded too.
  const reminded = new Set(facts.filter((f) => f.workflow?.instalment === "per_period").map((f) => f.key));
  const late = a.everyGift ? lateGifts(a, a.graceDays, reminded).map((f) => ({ f, events: [<Event>{ kind: "reminder", id: `reminder:${f.key}:${addDays(a.today, -f.behindDays)}`, sendDate: a.today, ...plainReminder(f, a) }] })) : [];
  for (const { f, events } of [...facts.map((f) => ({ f, events: eventsOf(f, a) })), ...late]) {
    for (const e of events) {
      if (have.has(e.id)) continue;
      if (!e.template) { skipped.push({ kind: e.kind, giftKey: f.key, why: e.missing }); continue; }
      const token = a.newToken();
      const reportLink = `${a.settings.baseUrl.replace(/\/+$/, "")}/r/${a.org ? `${a.org}/` : ""}${token}`;
      const password = a.newPassword?.() ?? "";
      const { values, flags } = mergeFor(f, { settings: a.settings, graceDays: a.graceDays, renewalDays: a.renewalDays, reportLink, kind: e.kind, round: e.round ?? 1, sendDate: e.sendDate, password, withPassword: password !== "" && a.protection === "password" });
      have.add(e.id);
      fresh.push({
        id: e.id, kind: e.kind, sendDate: e.sendDate, donorId: f.donorId, donorName: f.donorName, email: "", giftKey: f.key, benefit: f.benefit,
        templateId: e.template.id, templateName: e.template.name, templateVersion: e.template.version, subject: renderTemplate(e.template.subject, known, { values, flags }, false).text,
        reportToken: token, reportLink, fromProfile: "", replyToProfile: "", status: "queued", statusAt: a.nowIso, statusNote: "", ...(e.round !== undefined ? { round: e.round } : {}),
        flags, mergeValues: values, builtAt: a.nowIso, access: { ...emptyAccess(), passwordPlain: password },
      });
    }
  }
  fresh.sort((x, y) => x.sendDate.localeCompare(y.sendDate) || x.id.localeCompare(y.id));
  return { fresh, skipped };
}

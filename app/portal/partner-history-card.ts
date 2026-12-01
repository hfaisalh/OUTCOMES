/**
 * partner-history-card.ts
 *
 * What it does: draws the History a partner sees on its own gift and its own beneficiary (DECISIONS 354): a list of what happened, newest first, in plain words, with the day and a short status. It shows "Reading the history..." while the server is asked, and a plain line when it cannot be read.
 * Who calls it: the gift details panel (app/portal/partner-batches.ts) and the beneficiary window (app/portal/partner-entry-form.ts), through partner-history-tab.ts. Depends on: the shared event line (app/timeline/timeline-card.ts) and the escape helper. Pure: it takes what was read and returns HTML.
 * Data flow: the screen state's history (by "kind:id") in; HTML out. The card says which thing it is about (data-pt-history), so the loader in partner-history.ts can fill it in place.
 *
 * Rules:
 * - Rule: what the server gives a partner holds no person's name, no donor and no link, so the lines show only what, when and a status.
 * - Rule: the list says its words, not colours: every event has its stage and status in words.
 */

import type { TimelineEvent } from "../../modules/24-timeline/types";
import { eventItem } from "../timeline/timeline-card";
import { esc } from "./partner-outcomes";

export interface PartnerHistoryState { state: "loading" | "ready" | "error"; events: TimelineEvent[] }

const NONE: Record<string, string> = { gift: "Nothing has happened to this gift yet.", beneficiary: "Nothing has happened to this beneficiary yet." };

export function partnerHistoryCard(history: Record<string, PartnerHistoryState> | undefined, kind: "gift" | "beneficiary", id: string): string {
  const at = `${kind}:${id}`, h = history?.[at];
  const body = h === undefined || h.state === "loading" ? `<p class="muted hist-note" role="status">Reading the history...</p>`
    : h.state === "error" ? `<p class="muted hist-note" role="status">The history could not be read. Close this tab and open it again to try once more.</p>`
    : h.events.length === 0 ? `<div class="empty">${NONE[kind]}</div>`
    : `<ol class="hist">${h.events.map((e) => eventItem(e)).join("")}</ol>`;
  // A plain block with a hidden heading, not a labelled section, so two Histories on screen never make two landmarks of the same name.
  return `<div class="hist-card pt-hist" data-pt-history="${esc(at)}"><h3 class="sr-only">History</h3><p class="muted hist-sub">What happened, newest first.</p>${body}</div>`;
}

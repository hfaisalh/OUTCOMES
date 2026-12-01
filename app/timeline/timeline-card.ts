/**
 * timeline-card.ts
 *
 * What it does: draws the History of a gift, a beneficiary or an outcome (DECISIONS 353): a list of what happened, newest first, each with its day, who, the stage it belongs to, a short status in words and a button to open what it is about; a filter by stage; and the plain lines about what cannot be shown.
 * Who calls it: the gift detail window (app/gifts/gift-detail.ts), the beneficiary window, and the history window for an outcome (timeline-window.ts). Depends on: the timeline module, timeline-state.ts, timeline-ui.ts, the menu icons and the View.
 * Data flow: the View and what is asked about in; HTML out. The buttons carry data-tl-stage and data-tl-open and are handled by timeline-events.ts.
 *
 * UX: a list, not colours: every event says its stage and its status in words, the filter buttons say how many each holds and which one is on, and the icons are only decoration beside the words.
 */

import { timelineOfBeneficiary, timelineOfGift, timelineOfOutcome } from "../../modules/24-timeline/timeline";
import { STAGES, stageLabel, type Stage, type TimelineEvent } from "../../modules/24-timeline/types";
import type { ScopeKind } from "../../modules/24-timeline/scopes";
import { shortDate } from "../shared/dates";
import { navIcon } from "../shared/nav-icons";
import { esc, type View } from "../shared/pages";
import { messagePreview } from "./message-preview";
import { timelineState } from "./timeline-state";
import { newTimelineUi, scopeId } from "./timeline-ui";

// The icon of each stage: the same line icons as the menu.
const ICON: Record<Stage, string> = { register: "beneficiaries", gift: "work-orders", payment: "work-orders", assignment: "assignment", confirmation: "confirmation", allocation: "allocate", delivery: "progress", review: "audit", report: "templates", complete: "confirmation", feedback: "rules", communication: "communications", release: "attention", renewal: "allocate" };
const OPEN: Record<string, string> = { beneficiary: "Open beneficiary", outcome: "Open outcome history", partner: "Open partner", gift: "Open gift" };
const NONE: Record<ScopeKind, string> = { gift: "Nothing has happened to this gift yet.", beneficiary: "Nothing has happened to this beneficiary yet.", outcome: "Nothing has happened to this outcome yet." };

export const eventItem = (e: TimelineEvent, v?: View): string => `<li class="hist-item"><span class="hist-ico" aria-hidden="true">${navIcon(ICON[e.stage])}</span><div class="hist-main">
    <div class="hist-text">${esc(e.text)}${e.status ? ` <span class="pill ${e.tone === "ok" ? "ready" : e.tone === "bad" ? "review" : ""}">${esc(e.status)}</span>` : ""}</div>
    <div class="hist-meta"><time datetime="${esc(e.at)}">${esc(shortDate(e.at.slice(0, 10)))}</time>${e.who ? ` · ${esc(e.who)}` : ""} · ${esc(stageLabel(e.stage))}${e.source === "log" ? " · from the change log" : ""}${e.link ? ` <button type="button" class="linkish" data-tl-open="${esc(`${e.link.kind}:${e.link.id}`)}">${OPEN[e.link.kind]}</button>` : ""}</div></div>${e.message && v ? messagePreview(v, e.message) : ""}</li>`;

// How many events a history holds, for the number on the History tab (DECISIONS 354).
export function historyCount(v: View, kind: ScopeKind, id: string): number {
  const ts = timelineState(v, (v.timelineUi ?? newTimelineUi()).changes[scopeId(kind, id)]);
  return (kind === "gift" ? timelineOfGift(ts, id) : kind === "beneficiary" ? timelineOfBeneficiary(ts, id) : timelineOfOutcome(ts, id)).events.length;
}

export function timelineCard(v: View, kind: ScopeKind, id: string): string {
  const ui = v.timelineUi ?? newTimelineUi();
  const changes = ui.changes[scopeId(kind, id)];
  const ts = timelineState(v, changes);
  const tl = kind === "gift" ? timelineOfGift(ts, id) : kind === "beneficiary" ? timelineOfBeneficiary(ts, id) : timelineOfOutcome(ts, id);
  const notes = v.live && changes === undefined ? ["Reading who took each step from the change log..."] : tl.notes;
  const held = STAGES.filter((s) => tl.events.some((e) => e.stage === s.id));
  const on = held.some((s) => s.id === ui.stage) ? ui.stage : "";
  const shown = on === "" ? tl.events : tl.events.filter((e) => e.stage === on);
  const filter = held.length > 1 ? `<div class="hist-filter" role="group" aria-label="Show only one stage"><button type="button" data-tl-stage="" aria-pressed="${on === ""}">All (${tl.events.length})</button>${held.map((s) => `<button type="button" data-tl-stage="${s.id}" aria-pressed="${on === s.id}">${esc(s.label)} (${tl.events.filter((e) => e.stage === s.id).length})</button>`).join("")}</div>` : "";
  return `<section class="gw-card hist-card" aria-label="History" data-tl-ensure="${esc(scopeId(kind, id))}"><h3>History</h3><p class="muted hist-sub">What happened, newest first.</p>${filter}${notes.map((n) => `<p class="muted hist-note" role="status">${esc(n)}</p>`).join("")}
    ${shown.length === 0 ? `<div class="empty">${NONE[kind]}</div>` : `<ol class="hist">${shown.map((e) => eventItem(e, v)).join("")}</ol>`}</section>`;
}

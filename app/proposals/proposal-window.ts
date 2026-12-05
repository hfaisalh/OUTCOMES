/**
 * proposal-window.ts
 *
 * What it does: the proposal window (DECISIONS 414) in six tabs: Overview, Items, Partners, Payments, Progress, and Close and log; and the small window that makes a new proposal.
 * Who calls it: proposals-events.ts, which puts it on the screen. Depends on: the tab files in this folder, modules/29-proposals (status) and the shared window tabs. Pure: data in, HTML out.
 *
 * UX: a dialog like every other window (Close, Esc, the keyboard kept inside); the status is in the header in words; every panel is drawn and the others hidden, so typed input survives a change of tab.
 */

import type { WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import { amendmentNote, statusOf, STATUS_WORDS } from "../../modules/29-proposals/status";
import type { Proposals } from "../../modules/29-proposals/types";
import { esc } from "../shared/pages";
import { windowTabs, winPanel, winTabOf } from "../shared/window-tabs";
import { closeTab } from "./proposal-close";
import { itemsTab } from "./proposal-items";
import { overviewTab } from "./proposal-overview";
import { partnersTab } from "./proposal-partners";
import { paymentsTab } from "./proposal-payments";
import { progressRows, progressTab, type StageOf } from "./proposal-progress";
import { REQ } from "../shared/required-mark";

export interface ProposalWindowData {
  proposals: Proposals;
  id: string;
  chosenTab?: { subject: string; tab: string };
  partners: { id: string; name: string }[];
  workOrders: WorkOrder[];
  assignedTo: (key: string) => string; // the partner's name a gift is assigned to, "" when none
  stageOf?: StageOf; // whether a gift is delivered and complete, from the Progress page's reading
  canApprove: boolean;
  today: string;
  error: string;
}

export function proposalWindowHtml(d: ProposalWindowData): string {
  const p = d.proposals.records.find((x) => x.id === d.id);
  if (!p) return "";
  const funder = d.proposals.funders.find((f) => f.id === p.funderId);
  const funderName = funder?.name ?? p.funderId;
  const partnerName = (id: string) => d.partners.find((x) => x.id === id)?.name ?? id;
  const tabs = [
    { id: "overview", label: "Overview" }, { id: "items", label: "Items", count: p.lines.length }, { id: "partners", label: "Partners" },
    { id: "payments", label: "Payments", count: p.tranches.length }, { id: "progress", label: "Progress" }, { id: "log", label: "Close and log" },
  ];
  const current = winTabOf(d.chosenTab, p.id, tabs);
  const panel = (id: string, html: string) => `<div class="prp-panel" ${winPanel("prp", id, current)}>${html}</div>`;
  const s = statusOf(p), amend = amendmentNote(p);
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="prp-title"><div class="pf-box prp-box">
    <header role="none" class="gw-head"><div><h2 id="prp-title">${esc(p.name)}</h2><div class="gw-sub muted">${esc(p.id)}, for ${esc(funderName)}, in ${esc(p.currency)}. ${STATUS_WORDS[s]}${amend ? `, ${esc(amend.toLowerCase())}` : ""}.</div></div><button type="button" data-prp="close" aria-label="Close">Close</button></header>
    ${d.error ? `<p class="prp-error" role="alert">${esc(d.error)}</p>` : ""}
    <div class="pf-body prp-tabs">${windowTabs("prp", p.id, tabs, current, "Sections of this proposal")}
      ${panel("overview", overviewTab(p, funderName, d.canApprove))}
      ${panel("items", itemsTab(p, funder, partnerName))}
      ${panel("partners", partnersTab(p, d.partners))}
      ${panel("payments", paymentsTab(p, d.canApprove, d.today))}
      ${panel("progress", progressTab(p, funderName, progressRows(p, d.workOrders, d.assignedTo, d.stageOf)))}
      ${panel("log", closeTab(p, d.proposals.records.filter((x) => x.id !== p.id && !x.closeOut).map((x) => ({ id: x.id, name: x.name })), partnerName, d.canApprove))}</div></div></div>`;
}

// The small window that makes a proposal: the funder, a name and, optionally, the dates and the CRM's own proposal id.
export function newProposalHtml(ps: Proposals, error: string): string {
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="prp-new-title"><div class="pf-box small">
    <header role="none" class="gw-head"><div><h2 id="prp-new-title">New proposal</h2><div class="gw-sub muted">Its lines come from the funder's price list.</div></div><button type="button" data-prp="close" aria-label="Close">Close</button></header>
    <form class="prp-form pf-body" data-prp-form="create">
      <label>Funder ${REQ}<select name="funderId" required>${ps.funders.map((f) => `<option value="${esc(f.id)}">${esc(f.name)} (${esc(f.currency)})</option>`).join("")}</select></label>
      <label>Name ${REQ}<input name="name" required autocomplete="off" placeholder="For example Water and care, Sindh"></label>
      <div class="prp-row"><label>Starts<input name="start" type="date"></label><label>Ends<input name="end" type="date"></label></div>
      <label>Proposal id from the CRM <span class="muted">(optional; left empty, AMAL Platform numbers it)</span><input name="proposalId" autocomplete="off"></label>
      ${error ? `<p class="prp-error" role="alert">${esc(error)}</p>` : ""}
      <div class="actions"><button type="submit" class="primary">Make the proposal</button><button type="button" data-prp="close">Cancel</button></div></form></div></div>`;
}

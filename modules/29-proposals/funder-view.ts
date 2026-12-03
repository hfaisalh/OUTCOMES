/**
 * funder-view.ts
 *
 * What it does: everything a funder's sign-in is given (DECISIONS 417): its own proposals, what is waiting for its approval, the money agreed and received, each line's progress, and each beneficiary or outcome its proposals pay for, told exactly as a donor's report tells it, kept up to date as the work moves through the workflow.
 * Who calls it: the funder handler (modules/00-platform/funder-handler.ts) and the tests. Depends on: proposals.ts, status.ts, terms.ts, approval.ts and the types. Pure.
 * Data flow: the proposals, the funder's id and the donor-level facts of the gifts its proposals released in; one plain object out, with nothing the funder may not see.
 *
 * Rules (privacy):
 * - Rule: only this funder's proposals, once MWF has sent them. Never another funder's, and never MWF's own draft.
 * - Rule: never a partner: no partner name, no price request, no partner price, no actual costs (they would show MWF's margin), and not the proposal's own log (it names partners). As far as the funder is concerned, MWF implements.
 * - Rule: a beneficiary or outcome is told as a donor's report tells it: the benefit, the beneficiary's first name or the outcome's reference, and the steps done and due. Nothing else about a person.
 * - Rule: a beneficiary or outcome stays in the view, kept up to date, for as long as it is allocated to the funder's gift (a living one keeps reporting while its months are paid).
 */

import { noticeText } from "./approval.js";
import { agreedValue, isApproved, latest, receivedValue, releasedOf } from "./proposals.js";
import { statusOf, STATUS_WORDS } from "./status.js";
import { nextForPayment } from "./terms.js";
import type { Proposals } from "./types.js";

// What a donor's report knows about one gift, and no more.
export interface DonorFacts { key: string; benefit: string; beneficiaryFirst: string; outcomeRef: string; progressText: string; percent: string; living: boolean; allocatedOn: string; completedOn: string; phases: { label: string; state: "done" | "due" | "later"; when: string }[] }
export interface FunderGift extends DonorFacts { proposalId: string; lineId: string; stage: string }
export interface FunderLine { id: string; item: string; kind: "once" | "living"; qty: number; months?: number; released: number; gifts: number; underway: number; complete: number; closed: boolean; pending: boolean } // pending: only in the version waiting for the funder
export interface FunderProposal {
  id: string; name: string; status: string; start: string; end: string; currency: string;
  agreed: number; received: number; due: number;
  next: { label: string; amount: number; milestone: string; met: boolean } | null;
  lines: FunderLine[];
  versions: { name: string; status: string; changes: string[]; when: string }[];
  closed: { words: string } | null;
}
export interface FunderSlice { funder: { id: string; name: string; currency: string }; waiting: { proposalId: string; name: string; version: string; notice: string }[]; proposals: FunderProposal[]; gifts: FunderGift[] }

// Where one gift stands, in a donor's words.
export function stageWords(f: DonorFacts | undefined): string {
  if (!f) return "Being arranged";
  if (f.completedOn) return "Complete";
  if (f.allocatedOn) return f.living ? "Supported now" : "In progress";
  return "Being arranged";
}

const VERSION = { draft: "Being prepared", sent: "Waiting for your approval", approved: "Approved", declined: "Declined" } as const;
const LEFTOVER = { general: "went to the organisation's general funds", refund: "was refunded to you", moved: "was moved to another proposal, as agreed", none: "" } as const;

// `gifts`: every work order made by a proposal, with the key its donor facts are kept under; `facts`: the donor facts by that key.
export function funderSlice(ps: Proposals, funderId: string, gifts: { key: string; proposalId: string; lineId: string }[], facts: Map<string, DonorFacts>): FunderSlice | null {
  const f = ps.funders.find((x) => x.id === funderId);
  if (!f) return null;
  // Rule: a proposal MWF has not sent yet is MWF's own draft, so the funder does not see it.
  const mine = ps.records.filter((p) => p.funderId === funderId && p.versions.some((v) => v.status !== "draft"));
  const ids = new Set(mine.map((p) => p.id));
  const shown: FunderGift[] = gifts.filter((g) => ids.has(g.proposalId)).map((g) => {
    const x = facts.get(g.key);
    return { ...(x ?? { key: g.key, benefit: "", beneficiaryFirst: "", outcomeRef: "", progressText: "", percent: "", living: false, allocatedOn: "", completedOn: "", phases: [] }), key: g.key, proposalId: g.proposalId, lineId: g.lineId, stage: stageWords(x) };
  });
  const waiting = mine.filter((p) => latest(p).status === "sent" && !p.closeOut).map((p) => ({ proposalId: p.id, name: p.name, version: latest(p).n === 1 ? "The proposal" : `Amendment ${latest(p).n - 1}`, notice: noticeText(p, f.name) }));
  const proposals: FunderProposal[] = mine.map((p) => {
    const agreed = agreedValue(p), received = receivedValue(p), t = nextForPayment(p);
    // Rule: only lines the funder has seen: approved ones, and those in the version sent to it.
    const seen = p.lines.filter((l) => isApproved(p, l) || (latest(p).status === "sent" && l.version === latest(p).n));
    const lines: FunderLine[] = seen.map((l) => {
      const g = shown.filter((x) => x.proposalId === p.id && x.lineId === l.id);
      return { id: l.id, item: l.itemName, kind: l.kind, qty: l.qty, ...(l.months ? { months: l.months } : {}), released: releasedOf(p, l.id), gifts: g.length, underway: g.filter((x) => x.stage === "In progress" || x.stage === "Supported now").length, complete: g.filter((x) => x.stage === "Complete").length, closed: !!l.closed, pending: !isApproved(p, l) };
    });
    const versions = p.versions.filter((v) => v.status !== "draft").map((v) => ({ name: v.n === 1 ? "The proposal" : `Amendment ${v.n - 1}`, status: VERSION[v.status], changes: v.changes, when: (v.decidedAt ?? v.sentAt ?? "").slice(0, 10) }));
    const c = p.closeOut;
    return {
      id: p.id, name: p.name, status: STATUS_WORDS[statusOf(p)] === "Choosing partners" ? "Approved, being arranged" : STATUS_WORDS[statusOf(p)], start: p.start, end: p.end, currency: p.currency,
      agreed, received, due: Math.max(0, Math.round((agreed - received) * 100) / 100),
      next: t ? { label: t.label, amount: t.amount, milestone: t.milestone, met: !!t.milestoneMet } : null,
      lines, versions,
      closed: c ? { words: c.underspend === "none" ? "Closed." : `Closed. ${c.amount} ${p.currency} left over ${LEFTOVER[c.underspend]}.` } : null,
    };
  });
  return { funder: { id: f.id, name: f.name, currency: f.currency }, waiting, proposals, gifts: shown };
}

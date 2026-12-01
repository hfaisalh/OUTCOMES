/**
 * proposals.ts
 *
 * What it does: a proposal and its lines (DECISIONS 414): making one for a funder, adding lines from the funder's catalogue, and changing an approved proposal only through an amendment (a new version) that the funder approves.
 * Who calls it: actions.ts, terms.ts, approval.ts and the tests. Depends on: types.ts. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: every change belongs to a version. The first is the original proposal; each later one is an amendment. A change made after a version was approved opens the next version as a draft.
 * - Rule: lines are added, never edited, once their version has been approved. More quantity or a new price is a NEW line, so work orders already made from the old line are never made again.
 *   While its version is still a draft, a line may be corrected or taken out.
 * - Rule: an approved line can only be closed, by an amendment, at what was released by then (units, or months for a living line). Nothing already released is undone.
 * - Rule: a line's price is copied from the funder's catalogue when it is added, so a later catalogue change never alters it.
 * - Rule: every change is written to the proposal's log: who, when, what.
 */

import type { Done, LineKind, Proposal, ProposalLine, Proposals, Version } from "./types.js";

const clean = (s: unknown, max = 120): string => String(s ?? "").trim().slice(0, max);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// --- Finding things ---
export const proposalOf = (ps: Proposals, id: string): Proposal | undefined => ps.records.find((p) => p.id === id);
export const latest = (p: Proposal): Version => p.versions[p.versions.length - 1] as Version;
export const approvedVersion = (p: Proposal): number => Math.max(0, ...p.versions.filter((v) => v.status === "approved").map((v) => v.n));
// Rule: a line counts once its version is approved; before that it is only proposed.
export const isApproved = (p: Proposal, l: { version: number }): boolean => p.versions.some((v) => v.n === l.version && v.status === "approved");
export const put = (ps: Proposals, p: Proposal): Proposals => ({ ...ps, records: ps.records.map((x) => (x.id === p.id ? p : x)) });

// What has been released of a line so far: units for a transactional line, months for a living one.
export const releasedOf = (p: Proposal, lineId: string): number => p.tranches.filter((t) => t.releasedAt !== undefined).flatMap((t) => t.releases).filter((r) => r.lineId === lineId).reduce((n, r) => n + r.qty, 0);
// What a line is worth in the proposal currency: units times price, or beneficiaries times months times the monthly price. A closed line counts only what was released.
export function lineValue(l: ProposalLine): number {
  const qty = l.kind === "living" ? l.qty * (l.closed ? l.closed.qty : (l.months ?? 0)) : (l.closed ? l.closed.qty : l.qty);
  return Math.round(qty * l.price * 100) / 100;
}

// --- Versions ---
// Rule: the version a change goes into. A draft (or one the funder declined, being put right) takes it; otherwise the next version opens as a draft.
export function withChange(p: Proposal, by: string, at: string, text: string): { proposal: Proposal; version: number } | { error: string } {
  const v = latest(p);
  if (v.status === "sent") return { error: `Version ${v.n} is with the funder. Record the funder's answer before changing anything.` };
  if (p.closeOut) return { error: "This proposal is closed." };
  const open: Version = v.status === "approved" ? { n: v.n + 1, status: "draft", at, by, changes: [] } : { ...v, status: "draft" };
  const versions = v.status === "approved" ? [...p.versions, { ...open, changes: [text] }] : p.versions.map((x) => (x.n === v.n ? { ...open, changes: [...open.changes, text] } : x));
  return { proposal: { ...p, versions, log: [...p.log, { at, by, text: `${versions.length > 1 ? `Amendment ${open.n - 1}` : "Draft"}: ${text}` }] }, version: open.n };
}

// --- Make a proposal ---
export function createProposal(ps: Proposals, input: { name: unknown; funderId: unknown; start?: unknown; end?: unknown; id?: unknown }, by: string, at: string): Done<{ proposals: Proposals; id: string }> {
  const name = clean(input.name), funderId = clean(input.funderId);
  const f = ps.funders.find((x) => x.id === funderId);
  if (!f) return { error: "Choose the funder first." };
  if (name === "") return { error: "Give the proposal a name." };
  const start = clean(input.start, 10), end = clean(input.end, 10);
  if ((start && !DAY.test(start)) || (end && !DAY.test(end))) return { error: "Choose the dates from the calendar." };
  if (start && end && end < start) return { error: "The end is before the start." };
  // Rule: the CRM's own proposal id is kept when it gives one, so the CRM and OUTCOMES name it the same. Otherwise OUTCOMES numbers it.
  const given = clean(input.id, 40);
  if (given && ps.records.some((p) => p.id === given)) return { error: `There is already a proposal ${given}.` };
  const counter = given ? ps.counter : ps.counter + 1;
  const id = given || `P-${String(counter).padStart(4, "0")}`;
  const p: Proposal = { id, name, funderId, currency: f.currency, start, end, createdAt: at, lines: [], versions: [{ n: 1, status: "draft", at, by, changes: [] }], tranches: [], payments: [], quotes: [], log: [{ at, by, text: `Proposal made for ${f.name}.` }] };
  return { value: { proposals: { ...ps, counter, records: [...ps.records, p] }, id } };
}

export function editDetails(ps: Proposals, id: string, input: { name: unknown; start: unknown; end: unknown }, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  if (!p) return { error: "That proposal was not found." };
  const name = clean(input.name), start = clean(input.start, 10), end = clean(input.end, 10);
  if (name === "") return { error: "Give the proposal a name." };
  if ((start && !DAY.test(start)) || (end && !DAY.test(end))) return { error: "Choose the dates from the calendar." };
  if (start && end && end < start) return { error: "The end is before the start." };
  return { value: put(ps, { ...p, name, start, end, log: [...p.log, { at, by, text: "Details changed." }] }) };
}

// --- Lines ---
export function addLine(ps: Proposals, id: string, input: { itemId: unknown; qty: unknown; kind: unknown; months?: unknown; price?: unknown }, by: string, at: string): Done<{ proposals: Proposals; lineId: string }> {
  const p = proposalOf(ps, id);
  if (!p) return { error: "That proposal was not found." };
  const funder = ps.funders.find((f) => f.id === p.funderId);
  const item = funder?.catalogue.find((c) => c.itemId === clean(input.itemId));
  if (!item) return { error: "Choose an item from the funder's catalogue. Add it to the catalogue first if it is not there." };
  const qty = Math.round(Number(input.qty));
  if (!(qty >= 1)) return { error: "Give a quantity of at least 1." };
  const kind: LineKind = input.kind === "living" ? "living" : "once";
  const months = Math.round(Number(input.months));
  if (kind === "living" && !(months >= 1)) return { error: "Give how many months the support runs." };
  // Rule: the price comes from the catalogue. A price typed for this line (agreed in negotiation) wins, and is kept on the line only.
  const typed = Math.round(Number(input.price) * 100) / 100;
  const price = typed > 0 ? typed : item.price;
  const lineId = `L${p.lines.length + 1}`;
  const r = withChange(p, by, at, `Add ${kind === "living" ? `${qty} × ${item.itemName} for ${months} months` : `${qty} × ${item.itemName}`} at ${price} ${p.currency}${kind === "living" ? " a month" : ""}.`);
  if ("error" in r) return r;
  const line: ProposalLine = { id: lineId, itemId: item.itemId, itemName: item.itemName, kind, qty, price, version: r.version, ...(kind === "living" ? { months } : {}) };
  return { value: { proposals: put(ps, { ...r.proposal, lines: [...r.proposal.lines, line] }), lineId } };
}

// Rule: a line may be taken out only while its version is still a draft. Afterwards it can only be closed.
export function removeLine(ps: Proposals, id: string, lineId: string, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  const l = p?.lines.find((x) => x.id === lineId);
  if (!p || !l) return { error: "That line was not found." };
  if (latest(p).n !== l.version || latest(p).status === "approved" || latest(p).status === "sent") return { error: "This line has been approved by the funder. Close it with an amendment instead." };
  if (p.tranches.some((t) => t.releases.some((r) => r.lineId === lineId))) return { error: "A payment term releases this line. Take it out of the payment terms first." };
  const r = withChange(p, by, at, `Take out ${l.itemName}.`);
  if ("error" in r) return r;
  return { value: put(ps, { ...r.proposal, lines: r.proposal.lines.filter((x) => x.id !== lineId) }) };
}

// Rule: close an approved line at what has been released, in an amendment. Its remainder is then not delivered (or is carried by a new line at a new price).
export function closeLine(ps: Proposals, id: string, lineId: string, reason: unknown, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  const l = p?.lines.find((x) => x.id === lineId);
  if (!p || !l) return { error: "That line was not found." };
  if (l.closed) return { error: "This line is already closed." };
  if (!isApproved(p, l)) return { error: "This line is not approved yet. Take it out instead." };
  const why = clean(reason, 200) || "Closed by amendment";
  const done = releasedOf(p, lineId);
  const r = withChange(p, by, at, `Close ${l.itemName} (${l.id}) at ${done} ${l.kind === "living" ? "months" : "released"}: ${why}.`);
  if ("error" in r) return r;
  return { value: put(ps, { ...r.proposal, lines: r.proposal.lines.map((x) => (x.id === lineId ? { ...x, closed: { qty: done, version: r.version, reason: why } } : x)) }) };
}

// --- Totals ---
export const agreedValue = (p: Proposal): number => Math.round(p.lines.filter((l) => isApproved(p, l)).reduce((t, l) => t + lineValue(l), 0) * 100) / 100;
export const receivedValue = (p: Proposal): number => Math.round(p.payments.reduce((t, x) => t + x.amount, 0) * 100) / 100;

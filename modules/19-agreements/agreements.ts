/**
 * agreements.ts
 *
 * What it does: the agreements library of a partner (DECISIONS 343). An agreement holds the rate agreed with a partner for each benefit it delivers, from a date. A new price is a NEW agreement: the old one is closed the day before, and stays in the library as history. An agreement is active only when both MWF and the partner have approved it. Each assignment records the agreement it was made under.
 * Who calls it: the server (modules/00-platform/agreements-handler.ts, partner-handler.ts and outcomes-handler.ts), the partner window and the partner's own screen. Depends on: nothing but its own types. Pure: no database, no screen, so it can be ported to Salesforce (Apex) or another stack (CLAUDE.md rule 4).
 *
 * Rules:
 * - Rule: an agreement belongs to one partner, starts on a date, ends on a date or stays open, and holds one rate for each benefit (a rate per unit, a currency, whether it is all inclusive, a note).
 * - Rule: nothing is edited once it has been approved. A change of price is a new agreement.
 * - Rule: it starts as a DRAFT. MWF approves it, which sends it to the partner ("awaiting the partner"). The partner approves or declines (with a reason). A declined agreement can be corrected and sent again. It is active only when BOTH have approved, from its start date until its end.
 * - Rule: when a new agreement is approved by both, the partner's open agreement that started before it ends the day before the new one starts.
 * - Rule: the agreement of a date is the one both have approved that covers it. A gift keeps the agreement it was assigned under, whatever happens to prices later.
 * - Rule: a partner sees only its own agreements, and never a draft.
 */

// --- Types ---
export interface Rate { itemId: string; rate: number; currency: string; inclusive: boolean; note?: string }
export interface Approval { by: string; at: string }
export interface Agreement {
  id: string; // AGR-0001, permanent
  partnerId: string;
  from: string; // YYYY-MM-DD, the first day it applies
  to?: string; // YYYY-MM-DD, the last day. Absent while open
  rates: Rate[];
  note: string;
  createdBy: string;
  createdAt: string;
  orgApproved?: Approval;
  partnerApproved?: Approval;
  declined?: Approval & { reason: string };
  revises?: string; // the agreement this is a new version of (DECISIONS 344), so a price change is made by revising, not by starting again
  carriedOver?: true; // made from the rates that were kept on the partner before agreements existed
}
export interface Agreements { records: Agreement[]; counter: number }
export const emptyAgreements = (): Agreements => ({ records: [], counter: 0 });
export type AgreementStatus = "draft" | "awaiting-partner" | "declined" | "scheduled" | "active" | "ended";
export const STATUS_LABEL: Record<AgreementStatus, string> = { draft: "Draft", "awaiting-partner": "Awaiting the partner", declined: "Declined by the partner", scheduled: "Approved, starts later", active: "Active", ended: "Ended" };
type Done<T> = { value: T } | { error: string };

const DAY = 86_400_000;
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const addDays = (d: string, n: number): string => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

// --- Where an agreement stands ---
export function statusOf(a: Agreement, today: string): AgreementStatus {
  if (a.declined) return "declined";
  if (!a.orgApproved) return "draft";
  if (!a.partnerApproved) return "awaiting-partner";
  if (a.from > today) return "scheduled";
  return a.to !== undefined && a.to < today ? "ended" : "active";
}

// --- The rate of a date ---
// Rule: the agreement of a date is the one both have approved that covers it. The latest start wins if two overlap.
export function agreementOn(list: Agreement[], partnerId: string, date: string): Agreement | undefined {
  return list.filter((a) => a.partnerId === partnerId && a.orgApproved && a.partnerApproved && a.from <= date && (a.to === undefined || date <= a.to)).sort((x, y) => y.from.localeCompare(x.from))[0];
}
export function rateFor(list: Agreement[], partnerId: string, itemId: string, date: string): { agreementId: string; rate: Rate } | undefined {
  const a = agreementOn(list, partnerId, date);
  const r = a?.rates.find((x) => x.itemId === itemId);
  return a && r ? { agreementId: a.id, rate: r } : undefined;
}

// --- Checking what a person typed ---
export interface AgreementInput { partnerId: string; from: string; rates: Rate[]; note?: string; revises?: string; dropOk?: boolean }
function clean(raw: unknown): Done<{ from: string; rates: Rate[]; note: string }> {
  const b = (raw ?? {}) as Record<string, unknown>;
  if (!isDate(b["from"])) return { error: "Give the day the agreement starts." };
  const list = Array.isArray(b["rates"]) ? b["rates"] : [];
  const seen = new Set<string>();
  const rates: Rate[] = [];
  for (const x of list as Record<string, unknown>[]) {
    const itemId = typeof x["itemId"] === "string" ? x["itemId"].trim() : "";
    const rate = Number(x["rate"]);
    const currency = typeof x["currency"] === "string" ? x["currency"].trim().toUpperCase() : "";
    if (itemId === "") return { error: "A rate needs its benefit." };
    if (seen.has(itemId)) return { error: "Each benefit can have only one rate in an agreement." };
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1_000_000_000) return { error: "Each rate must be a number above zero." };
    if (!/^[A-Z]{3}$/.test(currency)) return { error: "Give each rate a currency of three letters, for example GBP." };
    seen.add(itemId);
    rates.push({ itemId, rate: Math.round(rate * 100) / 100, currency, inclusive: x["inclusive"] !== false, ...(typeof x["note"] === "string" && x["note"].trim() !== "" ? { note: x["note"].trim().slice(0, 200) } : {}) });
  }
  if (rates.length === 0) return { error: "An agreement needs at least one rate." };
  return { value: { from: b["from"], rates, note: typeof b["note"] === "string" ? b["note"].trim().slice(0, 500) : "" } };
}


// --- What a revision changes ---
// Rule (DECISIONS 344): a new version is made from an agreement, so a price change is editing one number. This lists what is different, so nothing is lost by accident.
export interface RateChange { itemId: string; currency: string; from: number; to: number }
export function diffRates(base: Rate[], next: Rate[]): { changed: RateChange[]; added: string[]; dropped: string[]; unchanged: string[] } {
  const was = new Map(base.map((r) => [r.itemId, r]));
  const now = new Map(next.map((r) => [r.itemId, r]));
  const changed: RateChange[] = [], unchanged: string[] = [];
  for (const [id, r] of now) {
    const b = was.get(id);
    if (!b) continue;
    if (b.rate !== r.rate || b.currency !== r.currency || b.inclusive !== r.inclusive) changed.push({ itemId: id, currency: r.currency, from: b.rate, to: r.rate }); else unchanged.push(id);
  }
  return { changed, added: [...now.keys()].filter((id) => !was.has(id)), dropped: [...was.keys()].filter((id) => !now.has(id)), unchanged };
}

const find = (ag: Agreements, id: string): Agreement | undefined => ag.records.find((a) => a.id === id);
const replace = (ag: Agreements, a: Agreement): Agreements => ({ ...ag, records: ag.records.map((x) => (x.id === a.id ? a : x)) });
const editable = (a: Agreement): boolean => !a.orgApproved || a.declined !== undefined; // a draft, or one the partner declined

// --- What MWF does ---
// Rule: a new agreement must start after the latest one the partner has been sent, so the order of prices is never in doubt.
export function createAgreement(ag: Agreements, input: AgreementInput, by: string, at: string): Done<{ agreements: Agreements; id: string }> {
  if (!input.partnerId) return { error: "Choose the partner." };
  const c = clean(input);
  if ("error" in c) return c;
  const latest = ag.records.filter((a) => a.partnerId === input.partnerId && a.orgApproved).sort((x, y) => y.from.localeCompare(x.from))[0];
  if (latest && c.value.from <= latest.from) return { error: `A new agreement must start after the last one (${latest.from}).` };
  // Rule (DECISIONS 344): a new version cannot silently leave out a benefit the agreement it revises had. Each one left out must be confirmed.
  const base = input.revises ? ag.records.find((a) => a.id === input.revises && a.partnerId === input.partnerId) : undefined;
  if (input.revises && !base) return { error: "The agreement to revise was not found." };
  const dropped = base ? diffRates(base.rates, c.value.rates).dropped : [];
  if (dropped.length > 0 && input.dropOk !== true) return { error: `${dropped.join(", ")} would have no rate from this date. Add ${dropped.length === 1 ? "it" : "them"} back, or confirm that ${dropped.length === 1 ? "it" : "they"} should have none.` };
  const counter = ag.counter + 1;
  const id = `AGR-${String(counter).padStart(4, "0")}`;
  return { value: { id, agreements: { counter, records: [...ag.records, { id, partnerId: input.partnerId, ...c.value, ...(base ? { revises: base.id } : {}), createdBy: by, createdAt: at }] } } };
}

// Rule: only a draft, or one the partner declined, can be corrected. Correcting a declined one puts it back to a draft.
export function editAgreement(ag: Agreements, id: string, input: Omit<AgreementInput, "partnerId" | "revises">, _by: string): Done<Agreements> {
  const a = find(ag, id);
  if (!a) return { error: "That agreement was not found." };
  if (!editable(a)) return { error: "An approved agreement is not edited. Make a new agreement for a new price." };
  const c = clean(input);
  if ("error" in c) return c;
  const base = a.revises ? ag.records.find((x) => x.id === a.revises) : undefined;
  const dropped = base ? diffRates(base.rates, c.value.rates).dropped : [];
  if (dropped.length > 0 && input.dropOk !== true) return { error: `${dropped.join(", ")} would have no rate from this date. Add ${dropped.length === 1 ? "it" : "them"} back, or confirm that ${dropped.length === 1 ? "it" : "they"} should have none.` };
  const { declined: _d, orgApproved: _o, partnerApproved: _p, ...rest } = a;
  return { value: replace(ag, { ...rest, ...c.value }) };
}

export function orgApprove(ag: Agreements, id: string, by: string, at: string): Done<Agreements> {
  const a = find(ag, id);
  if (!a) return { error: "That agreement was not found." };
  if (a.orgApproved && !a.declined) return { error: "That agreement is already approved by the organisation." };
  const { declined: _d, ...rest } = a;
  return { value: replace(ag, { ...rest, orgApproved: { by, at } }) };
}

// Rule: MWF can take back an agreement the partner has not answered yet, to correct it.
export function withdraw(ag: Agreements, id: string): Done<Agreements> {
  const a = find(ag, id);
  if (!a) return { error: "That agreement was not found." };
  if (!a.orgApproved || a.partnerApproved) return { error: "Only an agreement waiting for the partner can be taken back." };
  const { orgApproved: _o, ...rest } = a;
  return { value: replace(ag, rest) };
}

// Rule: a draft that was never sent can be deleted. Anything the partner has seen is kept.
export function removeDraft(ag: Agreements, id: string): Done<Agreements> {
  const a = find(ag, id);
  if (!a) return { error: "That agreement was not found." };
  if (a.orgApproved) return { error: "An agreement that was sent to the partner is kept in the library." };
  return { value: { ...ag, records: ag.records.filter((x) => x.id !== id) } };
}

// --- What the partner does ---
const mine = (a: Agreement | undefined, partnerId: string): a is Agreement => a !== undefined && a.partnerId === partnerId;

export function partnerApprove(ag: Agreements, id: string, partnerId: string, by: string, at: string): Done<Agreements> {
  const a = find(ag, id);
  if (!mine(a, partnerId)) return { error: "That agreement was not found." };
  if (!a.orgApproved || a.declined) return { error: "That agreement is not waiting for your answer." };
  if (a.partnerApproved) return { error: "You have already approved that agreement." };
  const approved: Agreement = { ...a, partnerApproved: { by, at } };
  // Rule: the partner's open agreement that started before this one ends the day before this one starts.
  const records = ag.records.map((x) => (x.id === a.id ? approved : x.partnerId === partnerId && x.orgApproved && x.partnerApproved && x.to === undefined && x.from < approved.from ? { ...x, to: addDays(approved.from, -1) } : x));
  return { value: { ...ag, records } };
}

export function partnerDecline(ag: Agreements, id: string, partnerId: string, by: string, at: string, reason: unknown): Done<Agreements> {
  const a = find(ag, id);
  if (!mine(a, partnerId)) return { error: "That agreement was not found." };
  if (!a.orgApproved || a.partnerApproved) return { error: "That agreement is not waiting for your answer." };
  const text = typeof reason === "string" ? reason.trim().replace(/\s+/g, " ").slice(0, 300) : "";
  if (text === "") return { error: "Say why you decline, so the organisation can put it right." };
  return { value: replace(ag, { ...a, declined: { by, at, reason: text } }) };
}

// --- What each side may see ---
// Rule: a partner sees its own agreements and never a draft.
export const forPartner = (list: Agreement[], partnerId: string): Agreement[] => list.filter((a) => a.partnerId === partnerId && a.orgApproved !== undefined).sort((x, y) => y.from.localeCompare(x.from));
// How many agreements wait for the partner's answer.
export const waitingFor = (list: Agreement[], partnerId: string): number => forPartner(list, partnerId).filter((a) => !a.partnerApproved && !a.declined).length;

// --- Assignments record the agreement they were made under ---
// Rule: an assignment without an agreement takes the one in force on the day it was assigned. One that already has one keeps it.
export function stampAgreements<T extends { partnerId: string; at: string; agreementId?: string }>(records: T[], list: Agreement[]): T[] {
  return records.map((r) => {
    if (r.agreementId !== undefined) return r;
    const a = agreementOn(list, r.partnerId, r.at.slice(0, 10));
    return a ? { ...r, agreementId: a.id } : r;
  });
}

// --- The rates kept before agreements existed ---
// Rule: a partner with agreed rates on its profile (DECISIONS 290) and no agreement yet gets one carried over, active from the start and already approved on both sides, so nothing in use stops. Its prices can then be changed only by a new agreement.
export function carryOver(partners: { id: string; benefitTerms?: Record<string, { capacity?: number; costPerUnit?: number; currency?: string; inclusive?: boolean; note?: string }> }[], by: string, at: string): Agreements {
  let counter = 0;
  const records: Agreement[] = [];
  for (const p of partners) {
    const rates: Rate[] = Object.entries(p.benefitTerms ?? {}).flatMap(([itemId, t]) => (t.costPerUnit !== undefined && t.costPerUnit > 0 && /^[A-Za-z]{3}$/.test(t.currency ?? "") ? [{ itemId, rate: t.costPerUnit, currency: (t.currency as string).toUpperCase(), inclusive: t.inclusive !== false, ...(t.note ? { note: t.note } : {}) }] : []));
    if (rates.length === 0) continue;
    counter++;
    records.push({ id: `AGR-${String(counter).padStart(4, "0")}`, partnerId: p.id, from: "2000-01-01", rates, note: "The rates kept on the partner before agreements existed.", createdBy: by, createdAt: at, orgApproved: { by, at }, partnerApproved: { by, at }, carriedOver: true });
  }
  return { records, counter };
}

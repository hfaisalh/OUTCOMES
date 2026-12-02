/**
 * flow.ts
 *
 * What it does: the numbers behind the river chart (DECISIONS 406): how gifts to fulfil flow from the way they are paid, to the benefit, to where each stands now; and the gifts received each month by benefit.
 * Who calls it: app/dashboard/dashboard-data.ts and the tests. Depends on: nothing. Pure.
 * Data flow: one row for each gift in; columns of totals and the links between them out.
 *
 * Rules:
 * - Rule: every gift is counted once in each column, so the three columns add up to the same total.
 * - Rule: only the largest benefits are named. The rest are folded into "Other benefits", and what it holds is listed with each count (DECISIONS 410).
 * - Rule (DECISIONS 412): each block, band and folded benefit keeps the keys of the gifts in it, so a click can open exactly those gifts.
 * - Rule (DECISIONS 411): a row may carry a weight (its value in money). The river then measures value: blocks, bands, the largest benefits and Other benefits are all sums of the weights. No weight counts as 1, so the same function counts gifts.
 */

export const OTHER_BENEFITS = "Other benefits";

export const OTHER_PARTNERS = "Other partners";
export const NO_PARTNER = "No partner yet";
// partner: who delivers it (DECISIONS 422). When rows carry one, the river has a fourth column between the benefit and where it stands.
export interface FlowRow { source: string; benefit: string; stage: string; partner?: string; weight?: number; key?: string } // weight: the row's value, absent counts as 1; key: the gift's key
export interface FlowNode { col: 0 | 1 | 2 | 3; label: string; value: number; keys: string[] }
export interface FlowLink { from: number; to: number; value: number; keys: string[] } // positions in `nodes`
export interface Flow { nodes: FlowNode[]; links: FlowLink[]; total: number; other: { label: string; value: number; keys: string[] }[] } // other: what "Other benefits" holds, largest first (DECISIONS 410)

// The largest names first (ties by name), the rest folded. With weights, largest means the largest total weight.
export function topNames(names: string[], keep: number, weights?: number[]): Set<string> {
  const count = new Map<string, number>();
  names.forEach((n, i) => count.set(n, (count.get(n) ?? 0) + (weights?.[i] ?? 1)));
  return new Set([...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, keep).map(([n]) => n));
}

export function flow(rows: FlowRow[], stageOrder: string[], keep = 5, keepPartners = 5): Flow {
  const w = (r: FlowRow): number => r.weight ?? 1;
  const top = topNames(rows.map((r) => r.benefit), keep, rows.map(w));
  // Rule (DECISIONS 422): the partners column names the largest partners and folds the rest, as benefits are; "No partner yet" is always its own.
  const withPartner = rows.some((r) => r.partner !== undefined);
  const topP = topNames(rows.map((r) => r.partner ?? NO_PARTNER).filter((p) => p !== NO_PARTNER), keepPartners, rows.filter((r) => (r.partner ?? NO_PARTNER) !== NO_PARTNER).map(w));
  const named = rows.map((r) => ({ ...r, benefit: top.has(r.benefit) ? r.benefit : OTHER_BENEFITS, ...(withPartner ? { partner: (r.partner ?? NO_PARTNER) === NO_PARTNER ? NO_PARTNER : topP.has(r.partner!) ? r.partner! : OTHER_PARTNERS } : {}) }));
  const sumOf = (of: (r: FlowRow) => string, label: string): number => named.reduce((t, r) => t + (of(r) === label ? w(r) : 0), 0);
  const nodes: FlowNode[] = [];
  const column = (col: 0 | 1 | 2 | 3, labels: string[], of: (r: FlowRow) => string): void => {
    for (const label of labels) {
      const value = sumOf(of, label);
      if (value > 0) nodes.push({ col, label, value, keys: named.filter((r) => of(r) === label && w(r) > 0 && r.key !== undefined).map((r) => r.key!) });
    }
  };
  const bySize = (of: (r: FlowRow) => string): string[] => {
    const all = [...new Set(named.map(of))];
    const last = (x: string) => Number(x === OTHER_BENEFITS || x === OTHER_PARTNERS || x === NO_PARTNER);
    return all.sort((a, b) => last(a) - last(b) || sumOf(of, b) - sumOf(of, a) || a.localeCompare(b));
  };
  const stageCol = withPartner ? 3 : 2;
  column(0, bySize((r) => r.source), (r) => r.source);
  column(1, bySize((r) => r.benefit), (r) => r.benefit);
  if (withPartner) column(2, bySize((r) => r.partner ?? NO_PARTNER), (r) => r.partner ?? NO_PARTNER);
  column(stageCol, stageOrder, (r) => r.stage);
  const at = (col: number, label: string): number => nodes.findIndex((n) => n.col === col && n.label === label);
  const links = new Map<string, FlowLink>();
  for (const r of named) {
    if (w(r) <= 0) continue;
    const hops: [number, number][] = withPartner ? [[at(0, r.source), at(1, r.benefit)], [at(1, r.benefit), at(2, r.partner ?? NO_PARTNER)], [at(2, r.partner ?? NO_PARTNER), at(3, r.stage)]] : [[at(0, r.source), at(1, r.benefit)], [at(1, r.benefit), at(2, r.stage)]];
    for (const [from, to] of hops) {
      if (from < 0 || to < 0) continue;
      const key = `${from}>${to}`;
      const was = links.get(key);
      links.set(key, { from, to, value: (was?.value ?? 0) + w(r), keys: r.key === undefined ? was?.keys ?? [] : [...(was?.keys ?? []), r.key] });
    }
  }
  const folded = new Map<string, { value: number; keys: string[] }>();
  for (const r of rows) {
    if (top.has(r.benefit) || w(r) <= 0) continue;
    const was = folded.get(r.benefit) ?? { value: 0, keys: [] };
    folded.set(r.benefit, { value: was.value + w(r), keys: r.key === undefined ? was.keys : [...was.keys, r.key] });
  }
  const other = [...folded].map(([label, x]) => ({ label, ...x })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  return { nodes, links: [...links.values()].sort((a, b) => a.from - b.from || a.to - b.to), total: named.reduce((t, r) => t + w(r), 0), other };
}

// --- Gifts received each month ---
export interface MonthStack { months: string[]; series: { label: string; values: number[] }[] }

// The last `back` months up to today's, oldest first, as yyyy-mm.
export function lastMonths(today: string, back: number): string[] {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
  return Array.from({ length: back }, (_, i) => new Date(Date.UTC(y, m - back + i, 1)).toISOString().slice(0, 7));
}

export function monthStack(payments: { day: string; benefit: string }[], today: string, back = 12, keep = 4): MonthStack {
  const months = lastMonths(today, back);
  const inside = payments.filter((p) => months.includes(p.day.slice(0, 7)));
  const top = topNames(inside.map((p) => p.benefit), keep);
  const labels = [...top, ...(inside.some((p) => !top.has(p.benefit)) ? [OTHER_BENEFITS] : [])];
  return { months, series: labels.map((label) => ({ label, values: months.map((m) => inside.filter((p) => p.day.slice(0, 7) === m && (label === OTHER_BENEFITS ? !top.has(p.benefit) : p.benefit === label)).length) })) };
}

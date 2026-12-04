/**
 * flow.ts
 *
 * What it does: the numbers behind the river chart (DECISIONS 406, phases from DECISIONS 434): how gifts to fulfil flow through any number of columns, each gift with one place in every column; and the gifts received each month by benefit.
 * Who calls it: app/dashboard/dashboard-data.ts (which says what the columns are and where each gift stands in them) and the tests. Depends on: nothing. Pure.
 * Data flow: one row for each gift and the description of the columns in; the blocks of each column and the links between neighbouring columns out.
 *
 * Rules:
 * - Rule: every gift is counted once in each column, so every column adds up to the same total.
 * - Rule: a column of names (benefits, partners) shows only its largest and folds the rest into one block ("Other benefits", "Other partners"); what Other benefits holds is listed with each figure (DECISIONS 410).
 * - Rule: a column of steps (delivered, complete) keeps the order it is given, least done first, whatever the sizes.
 * - Rule: a block that says a gift is not there yet ("Not assigned yet") is never folded, comes last in a column of names, and is marked quiet so it is drawn in grey.
 * - Rule (DECISIONS 412): each block, band and folded benefit keeps the keys of the gifts in it, so a click can open exactly those gifts.
 * - Rule (DECISIONS 411): a row may carry a weight (its value in money). The river then measures value: blocks, bands, the largest names and the folded block are all sums of the weights. No weight counts as 1, so the same function counts gifts.
 */

export const OTHER_BENEFITS = "Other benefits";
export const OTHER_PARTNERS = "Other partners";

// One gift: its place in each column, in the order of the columns.
export interface FlowRow { at: string[]; weight?: number; key?: string } // weight: the row's value, absent counts as 1; key: the gift's key
// One column: a column of names keeps its largest (`keep`) and folds the rest into `other`; a column of steps lists them in `steps`, least done first. `quiet` are the places that mean "not there yet".
export interface FlowColumn { keep?: number; other?: string; steps?: string[]; quiet?: string[] }
export interface FlowNode { col: number; label: string; value: number; keys: string[]; quiet?: true; step?: number } // step: how far along a column of steps, from 0 (least) to 1 (most)
export interface FlowLink { from: number; to: number; value: number; keys: string[] } // positions in `nodes`
export interface Flow { nodes: FlowNode[]; links: FlowLink[]; total: number; other: { label: string; value: number; keys: string[] }[] } // other: what "Other benefits" holds, largest first (DECISIONS 410)

// The largest names first (ties by name), the rest folded. With weights, largest means the largest total weight.
export function topNames(names: string[], keep: number, weights?: number[]): Set<string> {
  const count = new Map<string, number>();
  names.forEach((n, i) => count.set(n, (count.get(n) ?? 0) + (weights?.[i] ?? 1)));
  return new Set([...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, keep).map(([n]) => n));
}

export function flow(rows: FlowRow[], columns: FlowColumn[]): Flow {
  const w = (r: FlowRow): number => r.weight ?? 1;
  // --- Fold each column of names down to its largest ---
  const tops = columns.map((col, c) => {
    if (col.keep === undefined) return null;
    const named = rows.filter((r) => (r.at[c] ?? "") !== "" && !(col.quiet ?? []).includes(r.at[c] ?? ""));
    return topNames(named.map((r) => r.at[c] ?? ""), col.keep, named.map(w));
  });
  const place = (r: FlowRow, c: number): string => {
    const label = r.at[c] ?? "", col = columns[c]!;
    return label === "" || tops[c] === null || tops[c]!.has(label) || (col.quiet ?? []).includes(label) ? label : col.other ?? label;
  };
  const named = rows.map((r) => ({ ...r, at: columns.map((_, c) => place(r, c)) }));
  // --- The blocks of each column ---
  const nodes: FlowNode[] = [];
  columns.forEach((col, c) => {
    const sum = (label: string): number => named.reduce((t, r) => t + (r.at[c] === label ? w(r) : 0), 0);
    const present = [...new Set(named.map((r) => r.at[c]!))];
    // Names by size, the folded block and then the quiet ones last; steps in the order given.
    const rank = (x: string): number => ((col.quiet ?? []).includes(x) ? 2 : x === col.other ? 1 : 0);
    const labels = col.steps ? [...col.steps.filter((x) => present.includes(x)), ...present.filter((x) => !col.steps!.includes(x))] : present.sort((a, b) => rank(a) - rank(b) || sum(b) - sum(a) || a.localeCompare(b));
    for (const label of labels) {
      const value = sum(label);
      if (value <= 0 || label === "") continue; // "": the gift has not reached this column, so there is no block and its band stops before it
      const at = col.steps ? col.steps.indexOf(label) : -1;
      nodes.push({ col: c, label, value, keys: named.filter((r) => r.at[c] === label && w(r) > 0 && r.key !== undefined).map((r) => r.key!), ...((col.quiet ?? []).includes(label) || label === col.other ? { quiet: true as const } : {}), ...(at >= 0 ? { step: col.steps!.length > 1 ? at / (col.steps!.length - 1) : 1 } : {}) });
    }
  });
  // --- The links between neighbouring columns ---
  const at = (col: number, label: string): number => nodes.findIndex((n) => n.col === col && n.label === label);
  const links = new Map<string, FlowLink>();
  for (const r of named) {
    if (w(r) <= 0) continue;
    for (let c = 0; c + 1 < columns.length; c++) {
      const from = at(c, r.at[c]!), to = at(c + 1, r.at[c + 1]!);
      if (from < 0 || to < 0) continue;
      const key = `${from}>${to}`;
      const was = links.get(key);
      links.set(key, { from, to, value: (was?.value ?? 0) + w(r), keys: r.key === undefined ? was?.keys ?? [] : [...(was?.keys ?? []), r.key] });
    }
  }
  // --- What "Other benefits" holds ---
  const bc = columns.findIndex((col) => col.other === OTHER_BENEFITS);
  const folded = new Map<string, { value: number; keys: string[] }>();
  if (bc >= 0) for (const r of rows) {
    const label = r.at[bc] ?? "";
    if (tops[bc]!.has(label) || w(r) <= 0) continue;
    const was = folded.get(label) ?? { value: 0, keys: [] };
    folded.set(label, { value: was.value + w(r), keys: r.key === undefined ? was.keys : [...was.keys, r.key] });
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

/**
 * sample-world.ts
 *
 * What it does: makes the invented "sample world" (DECISIONS 329, 374): three tables shaped like the CRM Export Centre files (donation lines, catalogue, recurring plans), with every date counted back from one day, so the gifts are of every age and plans are in every state.
 * Who calls it: the server when a sandbox loads sample data (modules/00-platform/outcomes/sample-gifts.ts) and scripts/make-sample-world.mjs, which writes the same tables to samples/world/. It imports nothing, so a plain node script can load it.
 * Data flow: the day to count back from (YYYY-MM-DD) in; three tables out, each with its header row first.
 *
 * Rules:
 * - Rule: every donor is "Sample Supporter" and nothing holds an email, phone or address. Never put real data here.
 * - Covers: sponsorships that run until cancelled (new, mid-way, paused, cancelled, overdue), a limited scholarship (one finished), pumps paid once and in instalments, a home, a family start, a medical camp and a gift that needs no feedback.
 * - Covers: a custom amount (the benefit is chosen by hand, DECISIONS 384) and a plan replaced by a new one (the continuation question, DECISIONS 383). Both are added last, so the earlier line and plan numbers never move.
 */

export type Cell = string | number;
export interface SampleTables { lines: Cell[][]; catalogue: Cell[][]; plans: Cell[][] }
interface Item { code: string; name: string; cause: string; causeSku: string; project: string; feedback: string; sub: string; planned: string; cancel: string; cost: number; period: string; intention: string }

export function sampleWorldTables(day: string): SampleTables {
  const base = new Date(`${day}T09:00:00Z`);
  const p2 = (n: number): string => String(n).padStart(2, "0");
  const dmy = (offset: number): string => { const d = new Date(base.getTime() + offset * 86400000); return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p2(10 + (Math.abs(offset) % 8))}:${p2((Math.abs(offset) * 7) % 60)}`; };

  // --- The items (the catalogue) ---
  const ITEMS: Record<string, Item> = {
    ORP: { code: "MWF-ORP-001", name: "Orphan Sponsorship Monthly", cause: "Orphans", causeSku: "ORP", project: "Aghosh Orphan Home", feedback: "Feedback report", sub: "Yes", planned: "", cancel: "Yes", cost: 30, period: "Monthly", intention: "Sadaqah" },
    HIF: { code: "MWF-HIF-001", name: "Hifz Sponsorship Monthly", cause: "Hifz", causeSku: "HIF", project: "Hifz Academy", feedback: "Feedback report", sub: "Yes", planned: "", cancel: "Yes", cost: 25, period: "Monthly", intention: "Sadaqah" },
    ALM: { code: "MWF-ALM-001", name: "Aalim Scholarship", cause: "Scholarships", causeSku: "SCH", project: "Scholarship Programme", feedback: "Feedback report", sub: "Yes", planned: "12", cancel: "No", cost: 40, period: "Recurring", intention: "Sadaqah" },
    SPU: { code: "MWF-WAT-001", name: "Small Pump", cause: "Water", causeSku: "WAT", project: "Water for Villages", feedback: "Feedback report", sub: "No", planned: "", cancel: "", cost: 150, period: "One-time", intention: "Sadaqah Jariyah" },
    LPU: { code: "MWF-WAT-002", name: "Large Pump", cause: "Water", causeSku: "WAT", project: "Water for Villages", feedback: "Feedback report", sub: "Yes", planned: "4", cancel: "No", cost: 150, period: "Recurring", intention: "Sadaqah Jariyah" },
    BLD: { code: "MWF-BLD-001", name: "Build A Home", cause: "Housing", causeSku: "HOU", project: "Homes for Families", feedback: "Feedback report", sub: "Yes", planned: "6", cancel: "No", cost: 500, period: "Recurring", intention: "Sadaqah Jariyah" },
    FAM: { code: "MWF-FAM-001", name: "Family Startup", cause: "Livelihood", causeSku: "LIV", project: "Livelihood Fund", feedback: "Feedback report", sub: "No", planned: "", cancel: "", cost: 250, period: "One-time", intention: "Sadaqah" },
    MED: { code: "MWF-MED-001", name: "Medical Camp (One Day)", cause: "Health", causeSku: "HEA", project: "Medical Camps", feedback: "Feedback report", sub: "No", planned: "", cancel: "", cost: 100, period: "One-time", intention: "Sadaqah" },
    CUS: { code: "MWF-CUS-001", name: "Custom Amount", cause: "General", causeSku: "GEN", project: "Water for Villages", feedback: "Feedback report", sub: "No", planned: "", cancel: "", cost: 475, period: "One-time", intention: "Sadaqah" },
    GEN: { code: "MWF-GEN-001", name: "General Donation", cause: "General", causeSku: "GEN", project: "Where Needed Most", feedback: "Acknowledgement only", sub: "No", planned: "", cancel: "", cost: 20, period: "One-time", intention: "Sadaqah" },
  };

  // --- The plans: where each started (days before the base day), how many payments were made, and its state ---
  const PLANS: [string, number, number, string, number?][] = [
    ["ORP", -150, 5, "active"], ["ORP", -95, 4, "active"], ["ORP", -60, 2, "active"], ["ORP", -12, 1, "active"], ["ORP", -120, 3, "paused"], ["ORP", -100, 2, "cancelled"], ["ORP", -40, 2, "active", -20], ["ORP", -3, 1, "active"],
    ["HIF", -70, 3, "active"], ["HIF", -20, 1, "active"], ["HIF", -5, 1, "active"],
    ["ALM", -335, 12, "completed"], ["ALM", -75, 3, "active"],
    ["LPU", -90, 4, "completed"], ["LPU", -45, 2, "active"],
    ["BLD", -200, 6, "completed"],
  ];
  const ONCE: [string, number][] = [["SPU", -3], ["SPU", -9], ["SPU", -18], ["SPU", -40], ["SPU", -75], ["SPU", -130], ["FAM", -6], ["FAM", -35], ["FAM", -90], ["MED", -14], ["MED", -60], ["GEN", -4], ["GEN", -22]];

  const DONORS = "ABCDEFGHIJKLMN".split("");
  const head = ["Line ID", "Item Name", "Item Code", "Project", "Cause", "Intention", "Instalment no", "Subscription ID", "Order Quantity", "Order Reference", "Order Status", "Source", "Currency", "Item Cost", "Payment Gateway", "Merchant", "Donor ID", "Payment Date", "Period", "First Name (Billing)", "Last Name (Billing)", "Item Bundle", "Total Amount"];
  const lines: Cell[][] = [head];
  const plans: Cell[][] = [["Plan ID", "Plan status", "Instalments planned", "Until cancelled", "Instalments paid", "Gateway reference", "Opening order ID", "Next due"]];
  let line = 30000, order = 3000, planId = 600, d = 0;
  const add = (key: string, offset: number, n: Cell, sub: Cell, donor: string): void => {
    const it = ITEMS[key]!;
    lines.push([++line, it.name, it.code, it.project, it.cause, it.intention, sub ? n : "", sub ? sub : "0", 1, `REF-${++order}`, "Paid", "Website", "GBP", it.cost, "Credit / Debit Card", "Stripe", `D${200 + donor.charCodeAt(0) - "A".charCodeAt(0)}`, dmy(offset), it.period, "Sample", `Supporter ${donor}`, "", it.cost]);
  };
  for (const [key, start, paid, status, nextDueOffset] of PLANS) {
    const it = ITEMS[key]!; const id = ++planId; const gap = key === "BLD" || key === "LPU" ? 30 : 30;
    const donor = DONORS[d++ % DONORS.length]!; // one donor for the whole plan
    for (let k = 1; k <= paid; k++) add(key, start + gap * (k - 1), k, id, donor);
    const next = nextDueOffset ?? start + gap * paid;
    plans.push([id, status, it.planned, it.cancel === "Yes" ? "Yes" : "No", paid, `sub_world_${id}`, 7000 + id, status === "active" || status === "paused" ? dmy(next).slice(0, 10) : ""]);
  }
  for (const [key, offset] of ONCE) add(key, offset, "", "", DONORS[d++ % DONORS.length]!);
  // A custom amount: the donor chose the figure, so a person says what it pays for.
  add("CUS", -2, "", "", "O");
  // A replaced plan: the same sponsor's first plan stops, and a new one for the same benefit starts when the next payment was due.
  const replaced = (offsets: number[], status: string): void => {
    const id = ++planId;
    offsets.forEach((offset, k) => add("ORP", offset, k + 1, id, "P"));
    plans.push([id, status, "", "Yes", offsets.length, `sub_world_${id}`, 7000 + id, status === "active" ? dmy(offsets[offsets.length - 1]! + 30).slice(0, 10) : ""]);
  };
  replaced([-70, -40], "cancelled");
  replaced([-8], "active");
  // "Donor chooses" in a price column is how the catalogue marks a custom amount item (DECISIONS 129).
  const catalogue = [["Item SKU", "Item", "Cause SKU", "Cause", "Feedback type", "Subscription", "Instalments", "Continues until cancelled", "Price 1"], ...Object.values(ITEMS).map((i) => [i.code, i.name, i.causeSku, i.cause, i.feedback, i.sub, i.planned, i.cancel, i.code === ITEMS["CUS"]!.code ? "Donor chooses" : i.cost])];
  return { lines, catalogue, plans };
}

// A table as records keyed by its header, the shape a parsed file has.
export const asRecords = (table: Cell[][]): Record<string, string>[] => table.slice(1).map((row) => Object.fromEntries((table[0] ?? []).map((h, i) => [String(h), String(row[i] ?? "")])));

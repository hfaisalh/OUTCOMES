/**
 * adapter.ts
 *
 * What it does: turns the two Salesforce export files into feed rows, so everything after it (work orders, items, workflows, Needs attention) is the same as for the CRM files (DECISIONS 386).
 * Who calls it: app/session/salesforce.ts. Depends on: files.ts, matching.ts, plans.ts. Pure: no database, no screen, no clock (today is given).
 * Data flow: the recognised files, the saved work orders and the person's choices in; feed rows, a count of every line and the lists to check out.
 *
 * Rules:
 * - Rule: only lines that owe a delivery are gifts for OUTCOMES. A line's own tag in the designations file decides. A line with no tag
 *   takes the answer for its benefit: what a person chose, else what the file's tagged lines of that benefit mostly say (DECISIONS 465).
 * - Rule: a benefit nobody has answered for is never skipped quietly. Its lines are held and its row asks: choose its item, or "Not for OUTCOMES".
 * - Rule: the designations file is optional. Without it the saved answers decide, and every benefit not answered yet is asked about.
 * - Rule: every line read is counted once, as loaded or under one reason for leaving it out, so the counts add up.
 * - Rule: a gift the CRM files already brought is left out. A website gift the CRM files do not have is held unless a person includes it.
 * - Rule: a gift that looks like one the CRM files brought (lookalikes.ts) is held unless a person includes them (DECISIONS 388).
 * - Rule: a gift held by a rep is loaded as received and marked, with the rep's name when the file has it (DECISIONS 464).
 * - Rule: nothing doubtful is loaded by itself: unpaid, future dated, no donor number, or a quantity that is a share or unusually large.
 * - Rule: a sponsorship payment that may belong to a plan, or covers several months, is held unless a person includes them (DECISIONS 389).
 * - Rule: a line keeps the same key at every upload, so uploading again adds nothing twice.
 */

import type { FeedRow } from "../01c-crm-connector/feed.js";
import type { SfFiles, SfRecord } from "./files.js";
import { crmByOrder, crmItems, donorOf, isoDay, likelySameDonors, linkDonors, norm, sameGift, slug, suggestItem, type Existing, type ItemChoice, type SameDonor } from "./matching.js";
import { lookalikes } from "./lookalikes.js";
import { plansOf, unsureLines } from "./plans.js";
import { joinParts } from "./split-parts.js";
import { payRulesOf, type SavedPayRules } from "../04b-commitments/pay-rules.js";
import { causeAndProject } from "./cause-project.js";


export interface SfOptions {
  today: string; // yyyy-mm-dd
  from: string; // gifts dated before this are left out, "" for all
  benefitAs: Record<string, string>; // benefit name to the item it is: a CRM item id, "new", or "skip" (owes no delivery, DECISIONS 465). Absent: the suggestion
  sameDonors: string[]; // Salesforce donor numbers a person confirmed are the suggested CRM donor
  includeWebsite: boolean; // load website gifts the CRM files do not have
  catalogue?: ItemChoice[]; // the CRM's whole catalogue, when kept (DECISIONS 387)
  includeLookalikes?: boolean; // load gifts that look like CRM gifts anyway (DECISIONS 388)
  includeUnsure?: boolean; // load unsure sponsorship payments as one-off gifts anyway (DECISIONS 389)
  rules?: SavedPayRules; // the numbers the organisation changed on the Rules page (DECISIONS 395)
}

export const SKIP = "skip"; // a person said this benefit owes no delivery
export type LeftOut = "notImplementable" | "unknownBenefit" | "beforeFrom" | "notPaid" | "futureDate" | "noDonor" | "badQuantity" | "fromCrm" | "looksFromCrm" | "websiteNotInCrm" | "mayBelongToPlan" | "severalMonths" | "joinedPart";
export const LEFT_OUT_WORDS: Record<LeftOut, string> = {
  notImplementable: "Owes no delivery (not implementable)", unknownBenefit: "Benefit not seen before: say whether it owes a delivery", beforeFrom: "Dated before your start date", notPaid: "Not paid (unpaid, refunded or written off)", futureDate: "Dated in the future or no date",
  noDonor: "No donor number", badQuantity: "A share of one, or an unusually large quantity", fromCrm: "Already brought in by the CRM files", looksFromCrm: "Looks like a gift the CRM files already brought", websiteNotInCrm: "Website gift your CRM files do not have", mayBelongToPlan: "Single sponsorship payment from a donor who also has a plan for it", severalMonths: "Sponsorship payment worth several months", joinedPart: "Part of one payment recorded in two lines (added to the other line)",
};
export interface HeldLine { reason: LeftOut; ref: string; date: string; donor: string; benefit: string; quantity: string }
export interface BenefitRow { benefit: string; lines: number; recurring: number; itemId: string; itemName: string; chosen: string; ask?: true; waiting?: number } // ask: not seen before, `waiting` of its lines are held until a person answers
export interface SfResult {
  rows: FeedRow[];
  read: number;
  leftOut: Record<LeftOut, number>;
  held: HeldLine[]; // the doubtful lines, for a person to look at
  benefits: BenefitRow[];
  items: ItemChoice[];
  unchosen: number; // benefits that still need a CRM item chosen
  hasCatalogue: boolean;
  likelySame: SameDonor[];
  linkedDonors: number;
  alreadySaved: number; // rows that are already saved work orders
  plans: { active: number; stopped: number };
  crmWithoutOrderNo: number; // CRM gifts that cannot be recognised because their order number was not saved
  lookalikes: number; // gifts that look like CRM gifts, held or loaded as the person chose
  unsure: number; // sponsorship payments that need a person, held or loaded as the person chose
  noDelivery: string[]; // benefits the designations file says owe no delivery, to be remembered so the next upload needs no second file (DECISIONS 465)
}

const BENEFIT = "Outcome Activity: Benefit: Benefit Name";
const SPONSORSHIP_NAME = /sponsor|scholarship/i;
// Rule (DECISIONS 464): a gift a rep collected and has not banked yet counts as received. Work starts when it is entered.
const HELD_BY_REP = "held by representative";
const RECEIVED = new Set(["paid", HELD_BY_REP]);

export function adaptSalesforce(files: SfFiles, existing: Existing[], options: SfOptions): SfResult {
  // --- Does a line owe a delivery? (DECISIONS 465) ---
  const tagOf = new Map(files.tags.map((t) => [t["Gift Transaction Designation Name"] ?? "", t["Is Implementable?"] === "1"]));
  const learnt = new Map<string, number>(); // by benefit: tagged lines saying yes, less those saying no
  for (const g of files.gifts) { const t = tagOf.get(g["Name"] ?? ""); if (t !== undefined) learnt.set(g[BENEFIT] ?? "", (learnt.get(g[BENEFIT] ?? "") ?? 0) + (t ? 1 : -1)); }
  const owes = (g: SfRecord): boolean | undefined => {
    const own = tagOf.get(g["Name"] ?? "");
    if (own !== undefined) return own;
    const choice = options.benefitAs[g[BENEFIT] ?? ""];
    if (choice) return choice !== SKIP;
    const seen = learnt.get(g[BENEFIT] ?? "");
    return seen === undefined ? undefined : seen >= 0;
  };
  const asked = new Map<string, number>(); // benefits not seen before, and how many of their lines wait
  const byOrder = crmByOrder(existing);
  const rules = payRulesOf(options.rules);
  const links = linkDonors(files.gifts, byOrder, rules.orderDays);
  const catalogue = options.catalogue ?? [];
  const items = crmItems(existing, catalogue);
  const saved = new Set(existing.map((w) => w.key));
  const leftOut: Record<LeftOut, number> = { notImplementable: 0, unknownBenefit: 0, beforeFrom: 0, notPaid: 0, futureDate: 0, noDonor: 0, badQuantity: 0, fromCrm: 0, looksFromCrm: 0, websiteNotInCrm: 0, mayBelongToPlan: 0, severalMonths: 0, joinedPart: 0 };
  const held: HeldLine[] = [];
  let keep: { g: SfRecord; day: string; no: string; name: string; quantity: number }[] = [];
  const recognised = new Set<string>(); // CRM gifts already matched by order number
  const skip = (reason: LeftOut, g: SfRecord, show = true): void => {
    leftOut[reason]++;
    if (show) held.push({ reason, ref: g["Name"] ?? "", date: g["Donation Date"] ?? "", donor: donorOf(g["Legacy Donor Name"] ?? "").name, benefit: g[BENEFIT] ?? "", quantity: g["Quantity"] ?? "" });
  };

  // --- Which lines are gifts to load ---
  for (const g of files.gifts) {
    const day = isoDay(g["Donation Date"] ?? "");
    const donor = donorOf(g["Legacy Donor Name"] ?? "");
    const quantity = Number((g["Quantity"] ?? "").replace(/,/g, "") || "1");
    const website = (g["Website Order Id"] ?? "").trim();
    const need = owes(g);
    if (need === false) skip("notImplementable", g, false);
    else if (day !== "" && day < options.from) skip("beforeFrom", g, false);
    else if (!RECEIVED.has(norm(g["Status"] ?? ""))) skip("notPaid", g);
    else if (need === undefined) { asked.set(g[BENEFIT] ?? "", (asked.get(g[BENEFIT] ?? "") ?? 0) + 1); skip("unknownBenefit", g); }
    else if (day === "" || day > options.today) skip("futureDate", g);
    else if (donor.no === "") skip("noDonor", g);
    else if (sameGift(g, byOrder, rules.orderDays)) { recognised.add(sameGift(g, byOrder, rules.orderDays)!.key); skip("fromCrm", g, false); }
    else if (/^\d+$/.test(website) && norm(g["Channel"] ?? "") === "website" && !options.includeWebsite) skip("websiteNotInCrm", g);
    else if (!Number.isInteger(quantity) || quantity < 1 || quantity > rules.maxQuantity) skip("badQuantity", g);
    else keep.push({ g, day, no: donor.no, name: donor.name, quantity });
  }

  // Rule (DECISIONS 392): a monthly payment recorded as parts on one day is one payment again.
  const parts = rules.joinParts ? joinParts(keep.map((k) => k.g), rules.maxGap) : { joined: new Map<string, SfRecord>(), absorbed: new Set<string>() };
  leftOut.joinedPart = parts.absorbed.size;
  keep = keep.filter((k) => !parts.absorbed.has(k.g["Name"] ?? "")).map((k) => ({ ...k, g: parts.joined.get(k.g["Name"] ?? "") ?? k.g }));

  // --- Items, donors and plans ---
  const benefits = new Map<string, BenefitRow>();
  const chosenItem = (benefit: string): ItemChoice | undefined => {
    const choice = options.benefitAs[benefit];
    return choice === "new" ? undefined : choice ? items.find((i) => i.id === choice) : suggestItem(benefit, items);
  };
  const itemFor = (benefit: string): BenefitRow => {
    const had = benefits.get(benefit);
    if (had) return had;
    const choice = options.benefitAs[benefit];
    const item = chosenItem(benefit);
    // "" waits for a person: with the catalogue to hand, a new item is only ever made on purpose.
    const row = { benefit, lines: 0, recurring: 0, itemId: item?.id ?? `SF-${slug(benefit)}`, itemName: item?.name ?? benefit, chosen: item?.id ?? (choice === "new" || catalogue.length === 0 ? "new" : "") };
    benefits.set(benefit, row);
    return row;
  };
  // A benefit not seen before gets a row that waits for a person, whatever its name suggests.
  for (const [benefit, waiting] of asked) benefits.set(benefit, { benefit, lines: 0, recurring: 0, itemId: "", itemName: benefit, chosen: "", ask: true, waiting });
  const likelySame = likelySameDonors(new Map(keep.map((k) => [k.no, k.name])), existing, links);
  const confirmed = new Map(likelySame.filter((s) => options.sameDonors.includes(s.donorNo)).map((s) => [s.donorNo, { id: s.crmId, name: s.crmName }]));
  // Gifts that look like ones the CRM brought, although no order number says so. Their benefit keeps its row, so its choice can still be changed.
  const amountOf = (g: SfRecord): number => Number((g["Converted Original Amount"] ?? "").replace(/,/g, "")) || 0;
  const alike = lookalikes(keep.filter((k) => !saved.has(`SF-${k.g["Name"]}`)).map((k) => ({
    id: k.g["Name"] ?? "", donorId: (links.get(k.no) ?? confirmed.get(k.no))?.id ?? `SF-${k.no}`, donorName: k.name, itemId: chosenItem(k.g[BENEFIT] ?? "")?.id ?? "", unit: amountOf(k.g) / k.quantity, day: k.day,
  })), existing, recognised, rules.alikeDays);
  if (!options.includeLookalikes) {
    for (const k of keep) if (alike.has(k.g["Name"] ?? "")) { itemFor(k.g[BENEFIT] ?? ""); skip("looksFromCrm", k.g); }
    keep = keep.filter((k) => !alike.has(k.g["Name"] ?? ""));
  }
  // Sponsorship: tagged so in Salesforce, or named so. Only these are joined into plans by their pattern of payments.
  const tagged1 = new Set(files.tags.filter((t) => t["Is Sponsorship Item?"] === "1").map((t) => t["Gift Transaction Designation Name"]));
  const sponsorship = (g: SfRecord): boolean => tagged1.has(g["Name"] ?? "") || SPONSORSHIP_NAME.test(g[BENEFIT] ?? "");
  const newest = keep.reduce((m, k) => (k.day > m ? k.day : m), "");
  const plans = newest === "" ? new Map() : plansOf(keep.map((k) => k.g), newest, sponsorship, rules);
  const unsure = unsureLines(keep.map((k) => k.g), plans, sponsorship, rules);
  const stillSaved = (g: SfRecord): boolean => saved.has(`SF-${g["Name"]}`);
  if (!options.includeUnsure) {
    for (const k of keep) { const why = unsure.get(k.g["Name"] ?? ""); if (why && !stillSaved(k.g)) { itemFor(k.g[BENEFIT] ?? ""); skip(why, k.g); } }
    keep = keep.filter((k) => !unsure.has(k.g["Name"] ?? "") || stillSaved(k.g));
  }

  // --- The feed rows ---
  let alreadySaved = 0;
  const rows = keep.map(({ g, day, no, name, quantity }): FeedRow => {
    const item = itemFor(g[BENEFIT] ?? "");
    const plan = plans.get(g["Name"] ?? "");
    const donor = links.get(no) ?? confirmed.get(no) ?? { id: `SF-${no}`, name };
    const total = Number((g["Converted Original Amount"] ?? "").replace(/,/g, "")) || 0;
    const website = (g["Website Order Id"] ?? "").trim();
    const lineId = `SF-${g["Name"]}`;
    item.lines++;
    if (plan) item.recurring++;
    if (saved.has(lineId)) alreadySaved++;
    const where = causeAndProject(g["Outcome Activity: Name"], g["Outcome Activity: Benefit: Benefit Name"]); // "Orphan Sponsorship Aghosh Lahore" is the cause and the project (DECISIONS 497)
    return {
      line_id: lineId, transaction_ref: (g["Legacy Reference No."] ?? "").trim() || (g["Name"] ?? ""), order_no: /^\d+$/.test(website) ? website : "", source: "salesforce", status: "Paid", paid_at: day,
      supporter_id: donor.id, supporter_name: donor.name, item_id: item.itemId, item_name: item.itemName, item_feedback: "2",
      is_recurring: plan ? "1" : "0", instalment_count: "", subscription_id: plan?.id ?? "", instalment_number: plan ? String(plan.number) : "",
      plan_status: plan?.status ?? "", plan_next_due: plan?.nextDue ?? "", plan_paid: plan ? String(plan.paid) : "",
      amount: String(Math.round((total / quantity) * 100) / 100), line_total: String(total), currency: "GBP", quantity: String(quantity), bundle_qty: "1",
      held_by_rep: norm(g["Status"] ?? "") === HELD_BY_REP ? "1" : "", rep_name: (g["Legacy Rep"] ?? "").trim(),
      site: no.startsWith("US") ? "US" : no.startsWith("AU") ? "AU" : "GB", cause: where.cause, project_name: where.project, intention: (g["Intention"] ?? "").trim(),
    };
  });
  const planList = [...new Map([...plans.values()].map((p) => [p.id, p.status])).values()];
  return {
    rows, read: files.gifts.length, leftOut, held, items: [...items].sort((a, b) => a.name.localeCompare(b.name)), likelySame,
    unchosen: [...benefits.values()].filter((x) => x.chosen === "").length, hasCatalogue: catalogue.length > 0, linkedDonors: links.size, alreadySaved,
    benefits: [...benefits.values()].sort((a, b) => b.lines - a.lines || a.benefit.localeCompare(b.benefit)),
    plans: { active: planList.filter((s) => s === "active").length, stopped: planList.filter((s) => s === "cancelled").length },
    crmWithoutOrderNo: existing.filter((w) => !w.source && !w.orderNo).length,
    lookalikes: alike.size, unsure: unsure.size,
    noDelivery: [...learnt].filter(([b, yes]) => yes < 0 && !options.benefitAs[b]).map(([b]) => b),
  };
}

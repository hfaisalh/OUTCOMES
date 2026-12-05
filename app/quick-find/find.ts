/**
 * find.ts
 *
 * What it does: the rule of the quick find (DECISIONS 539): the list of places a person may open, and which of them match what they typed, best first.
 * Who calls it: app/quick-find/quick-find-window.ts and the tests. Depends on: the MenuEntry type from app/menu.ts. Pure: no screen, no state.
 * Data flow: menu entries -> places; typed words + places -> the matching places in order.
 */

import type { MenuEntry } from "../menu";

// --- Types ---
export interface Place {
  id: string; // the page id, which is what opening it needs
  entry: string; // the menu entry it sits under, which gives it its icon
  label: string; // the page's own name, as on its tab
  group: string; // the menu entry it sits under, shown small beside it ("" when the page is the entry)
  section: string; // Work, Data or Set up
  also: string; // other words people use for it, searched but not shown
}

// Rule: words people type that are not in a page's name. A page keeps its own name on screen; these only help the search.
const ALSO: Record<string, string> = {
  "work-orders": "donations orders transactions",
  attention: "problems unrouted review",
  "outcome-records": "outcomes pumps houses units",
  "outcome-list": "outcomes kinds",
  beneficiaries: "children orphans students people register",
  assignment: "assign partner route",
  confirmation: "partner answer accept decline",
  allocate: "allocation place release",
  progress: "delivery phases report feedback",
  dashboard: "charts figures scores reports",
  users: "people roles accounts access sign in",
  workflows: "stages journeys frameworks",
  benefits: "kinds fields",
  templates: "letters wording",
  communications: "emails messages",
  "data-feed": "crm connection salesforce",
  "data-files": "upload csv import",
  settings: "organisation profile logo sample",
  proposals: "funders source orders price list",
  partners: "agreements costs",
  projects: "diary distributions evidence",
};

// --- The places a person may open ---
/** Rule: only what the menu already shows this person. A page they may not see is not a place. */
export function placesOf(entries: MenuEntry[]): Place[] {
  return entries.flatMap((e) => e.pages.map((p) => ({ id: p.id, entry: e.id, label: p.label, group: e.pages.length > 1 || e.label !== p.label ? e.label : "", section: e.section, also: ALSO[p.id] ?? "" })));
}

// --- Matching ---
const plain = (s: string): string => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** How well one typed word fits a place: 0 is no fit. A name that starts with it beats a word inside the name, which beats the group, which beats the other words. */
function fit(word: string, p: Place): number {
  const label = plain(p.label), group = plain(p.group), also = plain(p.also);
  if (label.startsWith(word)) return 5;
  if (label.split(" ").some((w) => w.startsWith(word))) return 4;
  if (label.includes(word)) return 3;
  if (group.split(" ").some((w) => w.startsWith(word))) return 2;
  if (also.split(" ").some((w) => w.startsWith(word))) return 1;
  return 0;
}

/**
 * Rule: every typed word must fit the place somewhere. The best fits come first, and ties keep the order of the menu.
 * Nothing typed lists every place, in the order of the menu, so the box is also a map of the product.
 */
export function findPlaces(typed: string, places: Place[], most = 8): Place[] {
  const words = plain(typed).split(" ").filter(Boolean);
  if (!words.length) return places.slice(0, Math.max(most, places.length));
  const scored: { p: Place; score: number; at: number }[] = [];
  places.forEach((p, at) => {
    const fits = words.map((w) => fit(w, p));
    if (fits.every((f) => f > 0)) scored.push({ p, score: fits.reduce((a, b) => a + b, 0), at });
  });
  return scored.sort((a, b) => b.score - a.score || a.at - b.at).slice(0, most).map((s) => s.p);
}

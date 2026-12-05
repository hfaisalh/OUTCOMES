/**
 * gift-projects.ts
 *
 * What it does: projects a donor chooses: their CRM names, the partners that deliver them, and making them from gifts.
 * Who calls it: the rest of the app, through projects.ts, which offers everything here.
 * Depends on: the files it imports. Pure functions: no database, no screen.
 */

import type { Cluster, ClusterLevel } from "./clusters.js";
import { clean, same, uniqueId } from "./model.js";
import type { Changed, Project } from "./model.js";
import { eligiblePartners, text } from "./partner-profile.js";
import { matchProjects } from "./structure.js";
import { isDay } from "../38-diary/standing.js";

// ---- Projects: what a donor chooses, and which partners deliver it (DECISIONS 76) ----

// A project is the page of the website a donor gave from (Aghosh, Dadyal Orphan Complex). It is defined in the CRM as a name on the gift. Here it says which
// CRM names it answers to and which partners deliver it. The code calls it a GiftProject because `Project` still means a partner (to be renamed).
export interface GiftProject {
  id: string;
  name: string;
  crmName?: string; // the CRM's own project name, fixed once set: the project's hard link to the CRM, kept as the CRM spells it. "" means not linked to a CRM project. Absent: an older project, matched by its name (DECISIONS 159). `name` is the name shown in OUTCOMES.
  crmNames: string[]; // older: other CRM names it also answers to. Kept so nothing breaks, no longer edited
  partnerIds: string[]; // the partners that deliver it. Any of them can take a gift for it. The order is the priority order: the first takes work until it is full, then the next (DECISIONS 154)
  levels?: ClusterLevel[]; // older: a shared chain of levels. Read by clusterStateOf into labels, and dropped the next time the clusters change (DECISIONS 161)
  clusters?: Cluster[]; // the groups of beneficiaries inside it
  sample?: true; // made by the sample setup (DECISIONS 168), so it can be removed again
  sampleAttached?: { partnerIds: string[]; clusters: boolean }; // a real project the sample setup gave partners (and clusters, when `clusters` is true) to (DECISIONS 169, 171). Removing the sample takes those off again and leaves the rest
  auto?: true; // made automatically from the project name a gift carried, and not changed by a person since (DECISIONS 155)
  noShare?: true; // gifts for a benefit that costs more than one gift do NOT join one shared outcome here: each makes its own (DECISIONS 341). Absent: gifts share
  enrolAuto?: true; // the next in line on its waiting list is enrolled by itself whenever there is room (DECISIONS 246)
  itemIds?: string[]; // the benefits (gift items) it offers. Absent or empty means any item (DECISIONS 154)
  notes?: string;
  start?: string; // the day the work starts, YYYY-MM-DD (DECISIONS 530)
  plannedEnd?: string; // the day it is planned to finish. Absent: a standing programme with no end
  actualEnd?: string; // the day it did finish
  place?: string; // where it is, in words
  lead?: string; // who leads it
  folderLink?: string; // a link to a folder the project's files already sit in, outside AMAL (DECISIONS 540). Seen only by the organisation, never sent to a partner or a funder
}

/** Rule (DECISIONS 540): a files folder is a secure web link with a host and no spaces. Nothing else is kept. */
export const isFolderLink = (x: string): boolean => /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s<>"']*)?$/i.test(x);

// Used when a gift names a project that has no partner yet: the gift waits for a person, instead of being treated as general.
export const NO_PARTNER = "__no_partner__";

// Rule (DECISIONS 159): the CRM names a project answers to. Its CRM name once it has one, else (an older project) its own name, plus any older extra names. A project with no CRM link answers to none.
export const crmMatchNames = (g: GiftProject): string[] => (g.crmName === undefined ? [g.name, ...g.crmNames] : g.crmName !== "" ? [g.crmName, ...g.crmNames] : [...g.crmNames]);

export function saveGiftProject(gps: GiftProject[], partners: Project[], raw: Record<string, unknown>, id: string): Changed<GiftProject[]> {
  const name = text(raw["name"], 100);
  if (name === "") return { value: gps, error: "Give the project a name." };
  const existing = id !== "" ? gps.find((g) => g.id === id) : undefined;
  if (id !== "" && !existing) return { value: gps, error: "That project was not found." };
  if (gps.some((g) => g.id !== id && same(g.name, name))) return { value: gps, error: `There is already a project called "${name}".` };
  // Rule (DECISIONS 159): the CRM name is fixed once set. An older project takes its own name as its CRM name the first time it is saved. A new one may be linked to a CRM name, once, if no other project has it.
  const asked = text(raw["crmName"], 100);
  let crmName = existing?.crmName !== undefined && existing.crmName !== "" ? existing.crmName : existing && existing.crmName === undefined ? existing.name : asked;
  if (crmName !== "" && gps.some((g) => g.id !== id && crmMatchNames(g).some((x) => same(x, crmName)))) return { value: gps, error: `"${crmName}" already belongs to another project.` };
  if (existing && existing.crmName === "" && asked === "") crmName = "";
  const partnerIds = [...new Set((Array.isArray(raw["partnerIds"]) ? raw["partnerIds"] : []).filter((x): x is string => typeof x === "string" && partners.some((p) => p.id === x)))];
  const notes = text(raw["notes"], 1000);
  // Rule (DECISIONS 530): a project may say when it starts, when it is planned to finish and when it did, where it is and who leads it. A request that does not mention one keeps what the project has.
  const header: Partial<Pick<GiftProject, "start" | "plannedEnd" | "actualEnd" | "place" | "lead" | "folderLink">> = {};
  for (const k of ["start", "plannedEnd", "actualEnd"] as const) {
    const v = raw[k] === undefined ? existing?.[k] ?? "" : text(raw[k], 10);
    if (v !== "" && !isDay(v)) return { value: gps, error: "Give each date as a day." };
    if (v !== "") header[k] = v;
  }
  for (const k of ["place", "lead"] as const) { const v = raw[k] === undefined ? existing?.[k] ?? "" : text(raw[k], 120); if (v !== "") header[k] = v; }
  // Rule (DECISIONS 540): a project may point at a folder its files already sit in. Only a secure web link is kept, so a press on it can never run anything.
  const folderLink = raw["folderLink"] === undefined ? existing?.folderLink ?? "" : text(raw["folderLink"], 300);
  if (folderLink !== "" && !isFolderLink(folderLink)) return { value: gps, error: "Give the files folder as a link that starts with https://" };
  if (folderLink !== "") header.folderLink = folderLink;
  if (header.start && header.plannedEnd && header.plannedEnd < header.start) return { value: gps, error: "The planned end is before the start." };
  if (header.start && header.actualEnd && header.actualEnd < header.start) return { value: gps, error: "The finished date is before the start." };
  const itemIds = [...new Set((Array.isArray(raw["itemIds"]) ? raw["itemIds"] : []).filter((x): x is string => typeof x === "string" && x !== "").map((x) => x.slice(0, 100)))].slice(0, 1000);
  const enrolAuto = raw["enrolAuto"] === undefined ? existing?.enrolAuto === true : raw["enrolAuto"] === true; // a request that does not mention it keeps what the project has
  const noShare = raw["share"] === undefined ? existing?.noShare === true : raw["share"] === false; // Rule (DECISIONS 341): gifts share an outcome unless the project says not
  const gp: GiftProject = { id: existing?.id ?? uniqueId(name, new Set(gps.map((g) => g.id))), name, crmName, crmNames: existing?.crmNames ?? [], partnerIds, ...(enrolAuto ? { enrolAuto: true as const } : {}), ...(noShare ? { noShare: true as const } : {}), ...(itemIds.length ? { itemIds } : {}), ...(existing?.levels ? { levels: existing.levels } : {}), ...(existing?.clusters ? { clusters: existing.clusters } : {}), ...(notes !== "" ? { notes } : {}), ...header }; // saving the details keeps its clusters
  return { value: existing ? gps.map((g) => (g.id === gp.id ? gp : g)) : [...gps, gp] };
}

// Rule (DECISIONS 154): does a project offer an item? A project with no items listed offers any.
export const projectOffers = (gp: GiftProject, itemId: string): boolean => (gp.itemIds ?? []).length === 0 || (gp.itemIds ?? []).includes(itemId);

/**
 * Rule (DECISIONS 154): the vendors a project's work order can go to, for the Assignment decision, in the project's priority order. The project must offer the item. A vendor
 * must be active with its due diligence approved and in date, deliver the item, and not have its capacity for the item set to 0. Returns none when the project does not offer the item,
 * so the work order becomes an exception for a person to decide.
 */
export function projectVendors(gp: GiftProject, partners: Project[], itemId: string, today: string): Project[] {
  if (!projectOffers(gp, itemId)) return [];
  const eligible = eligiblePartners(partners, itemId, today);
  return gp.partnerIds.map((id) => eligible.find((p) => p.id === id)).filter((p): p is Project => p !== undefined);
}

// The items seen with a CRM project name on gifts, to start the list of benefits a new project offers. Excluded payments are left out.
export function itemsSeenWith(workOrders: { projectName?: string; itemId: string; status: string }[], crmName: string): string[] {
  const n = clean(crmName).toLowerCase();
  return [...new Set(workOrders.filter((w) => w.status !== "excluded" && clean(w.projectName ?? "").toLowerCase() === n && w.itemId !== "").map((w) => w.itemId))];
}

// Rule (DECISIONS 66, 155, 157): a gift has no project when its CRM project is blank or "Where Needed Most". Any other name is the donor's choice. A gift with no project is NOT a general fund
// that can go anywhere: it is for its own item, so it goes to partners and projects that deliver that item.
export const isGeneralProjectName = (name: string): boolean => { const n = clean(name).toLowerCase(); return n === "" || n === "where needed most"; };

/**
 * Rule (DECISIONS 155): a gift that carries a project creates that project automatically, the way an item appears when its first gift comes in. Every CRM project name on the work
 * orders that is not general, and that no project already answers to (by its name or one of its CRM names, ignoring capitals), becomes a project named as the CRM names it. It has
 * no vendor yet, so its gifts wait for a person, and it offers any benefit until a person limits it. Excluded payments are left out. Nothing that exists is changed.
 */
export function autoCreateProjects(gps: GiftProject[], workOrders: { projectName?: string; status: string }[]): { projects: GiftProject[]; added: string[] } {
  const known = new Set(gps.flatMap(crmMatchNames).map((x) => clean(x).toLowerCase()));
  const taken = new Set(gps.map((g) => g.id));
  const added: string[] = [];
  const out = [...gps];
  for (const w of workOrders) {
    const name = clean(w.projectName ?? "");
    if (w.status === "excluded" || isGeneralProjectName(name) || known.has(name.toLowerCase())) continue;
    const id = uniqueId(name, taken);
    taken.add(id);
    known.add(name.toLowerCase());
    out.push({ id, name: name.slice(0, 100), crmName: name.slice(0, 100), crmNames: [], partnerIds: [], auto: true });
    added.push(name);
  }
  return { projects: out, added };
}

export const removeGiftProject = (gps: GiftProject[], id: string): GiftProject[] => gps.filter((g) => g.id !== id);

/**
 * Rule (DECISIONS 76): the partners a gift goes to, from the project name on it. A project matches by its name or any of its CRM names. Its partners can all take
 * the gift. A project with no partner returns a marker that matches none, so the gift waits for a person. Before a name is set up as a project, a partner whose own
 * name or older alias matches still takes it. No match at all means a general gift, and the list is empty.
 */
export function partnersForGift(gps: GiftProject[], partners: Project[], crmName: string): Project[] {
  const n = clean(crmName);
  if (n === "") return [];
  const hit = gps.filter((g) => crmMatchNames(g).some((x) => same(x, n)));
  if (hit.length > 0) {
    const ids = new Set(hit.flatMap((g) => g.partnerIds));
    const found = partners.filter((p) => ids.has(p.id));
    return found.length > 0 ? found : [{ id: NO_PARTNER, name: "", aliases: [], levels: [], types: [] }];
  }
  return matchProjects(partners, n);
}

export interface CrmName {
  name: string; // as the CRM spells it on the donation lines
  gifts: number; // how many gifts carry it
  giftProjectId: string; // the project it belongs to, "" when it belongs to none (a general gift)
  suggestion: string; // a project id that looks like the same thing, "" when none. Only for names not in a project yet
}

const words = (s: string): string[] => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);

// Rule: the names the CRM uses on gifts, with how many gifts each has and the project each belongs to. Names are read from the work orders, so the list is always real.
// For a name in no project, a project that shares a whole word with it is suggested (Aghosh with Aghosh Orphan Homes). A person decides.
// How many gifts have no project (blank, or the CRM's Where Needed Most). Excluded payments are left out.
export const noProjectCount = (workOrders: { projectName?: string; status: string }[]): number => workOrders.filter((w) => w.status !== "excluded" && isGeneralProjectName(w.projectName ?? "")).length;

export function crmNamesOf(workOrders: { projectName?: string; status: string }[], gps: GiftProject[]): CrmName[] {
  const count = new Map<string, number>();
  for (const w of workOrders) {
    const n = clean(w.projectName ?? "");
    // Rule (DECISIONS 157): "Where Needed Most" is not a project. It means the donor did not choose one, so it is not listed here (see noProjectCount).
    if (n !== "" && !isGeneralProjectName(n) && w.status !== "excluded") count.set(n, (count.get(n) ?? 0) + 1);
  }
  return [...count.entries()].map(([name, gifts]): CrmName => {
    const own = gps.find((g) => crmMatchNames(g).some((x) => same(x, name)));
    return { name, gifts, giftProjectId: own?.id ?? "", suggestion: own ? "" : (gps.find((g) => words(g.name).some((w) => words(name).includes(w)))?.id ?? "") };
  }).sort((a, b) => b.gifts - a.gifts || a.name.localeCompare(b.name));
}

// Rule: put a CRM name in one project, or in none. It is taken off every other project first.
export function assignCrmName(gps: GiftProject[], crmName: string, giftProjectId: string): Changed<GiftProject[]> {
  const name = clean(crmName);
  if (name === "") return { value: gps, error: "That name is empty." };
  if (giftProjectId !== "" && !gps.some((g) => g.id === giftProjectId)) return { value: gps, error: "That project was not found." };
  return { value: gps.map((g) => { const rest = g.crmNames.filter((x) => !same(x, name)); return g.id === giftProjectId && !same(g.name, name) ? { ...g, crmNames: [...rest, name] } : { ...g, crmNames: rest }; }) };
}

// Rule: a setup from before projects existed has CRM names on its partners. Each distinct name becomes a project with those partners, once, and the partners' own names are cleared.
export function migrateGiftProjects(partners: Project[], gps: GiftProject[]): { partners: Project[]; giftProjects: GiftProject[] } {
  if (gps.length > 0 || !partners.some((p) => p.aliases.length > 0)) return { partners, giftProjects: gps };
  const byName = new Map<string, { name: string; ids: string[] }>();
  for (const p of partners) for (const a of p.aliases) { const k = a.toLowerCase(); const e = byName.get(k) ?? { name: a, ids: [] }; byName.set(k, { ...e, ids: [...new Set([...e.ids, p.id])] }); }
  const taken = new Set<string>();
  const giftProjects = [...byName.values()].map((e): GiftProject => { const id = uniqueId(e.name, taken); taken.add(id); return { id, name: e.name, crmNames: [], partnerIds: e.ids }; });
  return { partners: partners.map((p) => ({ ...p, aliases: [] })), giftProjects };
}

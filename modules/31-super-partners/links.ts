/**
 * links.ts
 *
 * What it does: the links between organisations for super partners (DECISIONS 436). A super partner is a partner that runs its own OUTCOMES organisation and may hand the work on to its own partners. A link says: this partner, in the organisation that funds, is that organisation; and there, the funding organisation is this funder.
 * Who calls it: the platform console's server actions (modules/00-platform/super-handler.ts), which keep the links in the platform's own place, and the tests. Depends on: nothing. Pure.
 * Data flow: the links and a request in; the links (changed) or a refusal out.
 *
 * Rules:
 * - Rule (DECISIONS 437): a link starts from the partner's own profile. Either the funding organisation makes the partner its own organisation, and the link is active at once; or it asks an organisation that already exists, and the link waits until that organisation's administrator accepts. The platform administrator sees every link and can remove one.
 * - Rule: a partner is linked to one organisation only, and an organisation is not linked to itself.
 * - Rule: links never make a circle: an organisation cannot be the super partner of one that is, through any number of links, its own super partner.
 * - Rule (DECISIONS 436): the funding organisation does not see the super partner's own partners. Whether it may is a switch on the link that only the platform administrator sets, off unless set.
 */

export interface SuperLink {
  id: string; // "L1", "L2"...
  upOrg: string; // the organisation that funds and hands gifts over
  partnerId: string; // the super partner, as a partner of upOrg
  downOrg: string; // the super partner's own organisation
  funderId: string; // upOrg, as a funder of downOrg. "" while the link is only asked for
  status?: "pending"; // asked for and not yet accepted by downOrg. Absent: active
  seePartners: boolean; // may upOrg see who downOrg's partners are: set by the platform administrator only
  at: string; // when it was made, ISO time
  by: string; // who made it
}
export interface Links { records: SuperLink[]; counter: number }
export const emptyLinks = (): Links => ({ records: [], counter: 0 });

type Result = { value: Links; link: SuperLink } | { error: string };

// The organisations an organisation hands work down to, through any number of links.
function below(links: Links, org: string, seen = new Set<string>()): Set<string> {
  for (const l of links.records) if (l.upOrg === org && !seen.has(l.downOrg)) { seen.add(l.downOrg); below(links, l.downOrg, seen); }
  return seen;
}

export function addLink(links: Links, raw: { upOrg: unknown; partnerId: unknown; downOrg: unknown; funderId: unknown }, by: string, at: string, pending = false): Result {
  const s = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
  const upOrg = s(raw.upOrg), partnerId = s(raw.partnerId), downOrg = s(raw.downOrg), funderId = s(raw.funderId);
  if (upOrg === "" || downOrg === "") return { error: "Choose both organisations." };
  if (partnerId === "") return { error: "Choose the partner that runs its own organisation." };
  if (funderId === "" && !pending) return { error: "The funder was not made in the super partner's organisation." };
  if (upOrg === downOrg) return { error: "An organisation cannot be its own super partner." };
  if (links.records.some((l) => l.upOrg === upOrg && l.partnerId === partnerId)) return { error: "That partner is already linked to an organisation." };
  if (links.records.some((l) => l.upOrg === upOrg && l.downOrg === downOrg)) return { error: "Those two organisations are already linked." };
  if (below(links, downOrg).has(upOrg)) return { error: "That would make a circle: the second organisation already hands work to the first." };
  const counter = links.counter + 1;
  const link: SuperLink = { id: `L${counter}`, upOrg, partnerId, downOrg, funderId: pending ? "" : funderId, seePartners: false, at, by, ...(pending ? { status: "pending" as const } : {}) };
  return { value: { records: [...links.records, link], counter }, link };
}

export const removeLink = (links: Links, id: unknown): Links => ({ ...links, records: links.records.filter((l) => l.id !== id) });
export function setSeePartners(links: Links, id: unknown, on: unknown): { value: Links } | { error: string } {
  if (typeof on !== "boolean") return { error: "It is on or off." };
  if (!links.records.some((l) => l.id === id)) return { error: "That link was not found." };
  return { value: { ...links, records: links.records.map((l) => (l.id === id ? { ...l, seePartners: on } : l)) } };
}

// A link that was asked for becomes active when the super partner's organisation accepts, with the funder made there.
export function acceptLink(links: Links, id: unknown, funderId: string): { value: Links; link: SuperLink } | { error: string } {
  const cur = links.records.find((l) => l.id === id);
  if (!cur || cur.status !== "pending") return { error: "That request was not found." };
  const { status: _s, ...rest } = cur;
  const link = { ...rest, funderId };
  return { value: { ...links, records: links.records.map((l) => (l === cur ? link : l)) }, link };
}

// The active links an organisation receives gifts through (it is the super partner), and those it hands gifts over through. A link only asked for hands nothing over.
const active = (l: SuperLink): boolean => l.status !== "pending";
export const linksInto = (links: Links | undefined, org: string): SuperLink[] => (links?.records ?? []).filter((l) => l.downOrg === org && active(l));
export const linksOutOf = (links: Links | undefined, org: string): SuperLink[] => (links?.records ?? []).filter((l) => l.upOrg === org && active(l));
// The requests waiting for an organisation's administrator, and the link of one partner whatever its state.
export const requestsFor = (links: Links | undefined, org: string): SuperLink[] => (links?.records ?? []).filter((l) => l.downOrg === org && !active(l));
export const linkOfPartner = (links: Links | undefined, org: string, partnerId: string): SuperLink | undefined => (links?.records ?? []).find((l) => l.upOrg === org && l.partnerId === partnerId);

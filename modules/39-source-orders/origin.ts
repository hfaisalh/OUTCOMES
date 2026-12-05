/**
 * origin.ts
 *
 * What it does: says what pays for a project (DECISIONS 531): gifts, a funder, or one of the organisation's own Sources. Read from the project's work orders, so it is always true.
 * Who calls it: the Projects page, the server (before a Source order is raised or approved) and the tests. Depends on: nothing. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a work order made by a Source order is "source"; one made by a proposal is "funder"; any other is a "gift". An excluded payment counts for nothing.
 * - Rule: a project has one origin. A Source order is refused for a project that already has gifts or a funder's work.
 * - Rule: gifts cannot be refused (they arrive from outside), so a project that ends up with two origins is shown as mixed for a person to put right.
 */

export type Origin = "gift" | "funder" | "source";
export const ORIGIN_WORDS: Record<Origin, string> = { gift: "Gifts", funder: "Funder", source: "Source" };

interface Tagged { status: string; proposal?: unknown; sourceOrder?: unknown }
export const originOfOrder = (w: Tagged): Origin => (w.sourceOrder ? "source" : w.proposal ? "funder" : "gift");

// The origins found among a project's work orders, in a fixed order. Empty: no work yet.
export function originsOf(workOrders: Tagged[]): Origin[] {
  const seen = new Set(workOrders.filter((w) => w.status !== "excluded").map(originOfOrder));
  return (["gift", "funder", "source"] as const).filter((o) => seen.has(o));
}

// The words shown on a project: "Source", "Gifts", "Mixed: Gifts and Source", or "" when it has no work yet.
export function originLabel(origins: Origin[]): string {
  if (origins.length === 0) return "";
  if (origins.length === 1) return ORIGIN_WORDS[origins[0]!];
  return `Mixed: ${origins.map((o) => ORIGIN_WORDS[o]).join(" and ")}`;
}

// Why a Source order may not be raised for a project, "" when it may.
export function sourceRefusal(projectName: string, origins: Origin[]): string {
  const other = origins.filter((o) => o !== "source");
  if (other.length === 0) return "";
  return `${projectName} is already paid for by ${other.map((o) => (o === "gift" ? "gifts" : "a funder")).join(" and ")}. A project has one origin: make a separate project for work paid from a Source.`;
}

// The origins of every project at once: `projectIdOf` says which project a work order belongs to ("" for none).
export function originsByProject<W extends Tagged>(workOrders: W[], projectIdOf: (w: W) => string): Map<string, Origin[]> {
  const by = new Map<string, W[]>();
  for (const w of workOrders) { const id = projectIdOf(w); if (id === "") continue; const list = by.get(id); if (list) list.push(w); else by.set(id, [w]); }
  return new Map([...by].map(([id, list]) => [id, originsOf(list)]));
}

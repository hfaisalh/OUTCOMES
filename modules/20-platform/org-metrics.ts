/**
 * org-metrics.ts
 *
 * What it does: the figures of one organisation for the OUTCOMES administrator's dashboard (DECISIONS 423): its gifts, how many are assigned and complete, its partners, beneficiaries, funders and proposals, its people by type, and when it was last used. Then the totals across organisations.
 * Who calls it: the platform console's server action (signin-handler.ts) and the tests. Depends on: nothing but plain shapes. Pure.
 * Data flow: an organisation's saved setup and work orders in; counts out.
 *
 * Rule (privacy): counts and dates only. Never a donor, a beneficiary, a person's name or an amount.
 */

export interface OrgMetrics {
  gifts: number; recurring: number; assigned: number; complete: number;
  partners: number; activePartners: number; served: number; // the people and households registered (named so the console never sends the word for a person)
  funders: number; proposals: number;
  people: { organisation: number; partner: number; funder: number };
  lastSignIn: string; // the latest sign-in of anyone in it, "" when nobody has
}

interface Shapes {
  workOrders: { status?: string; subscriptionId?: string; key: string }[];
  assignments?: { records: { key: string }[] };
  progress?: { records: { key: string; kind?: string; id?: string }[] };
  projects?: { status?: string }[];
  beneficiaries?: { records: unknown[] };
  proposals?: { funders: unknown[]; records: unknown[] };
  logins?: { role: string; lastSignIn?: string }[];
}

export function orgMetrics(s: Shapes): OrgMetrics {
  const live = s.workOrders.filter((w) => w.status !== "excluded");
  // A recurring gift counts once, as on every screen.
  const gifts = new Set(live.map((w) => (w.subscriptionId ? `sub:${w.subscriptionId}` : w.key)));
  const recurring = new Set(live.filter((w) => w.subscriptionId).map((w) => w.subscriptionId)).size;
  const complete = new Set((s.progress?.records ?? []).filter((r) => r.id === "complete").map((r) => r.key));
  const logins = s.logins ?? [];
  const typeOf = (role: string) => (role === "partner" ? "partner" : role === "funder" ? "funder" : "organisation");
  return {
    gifts: gifts.size, recurring,
    assigned: (s.assignments?.records ?? []).filter((a) => gifts.has(a.key)).length,
    complete: [...complete].filter((k) => gifts.has(k)).length,
    partners: (s.projects ?? []).length, activePartners: (s.projects ?? []).filter((p) => p.status === "active").length,
    served: (s.beneficiaries?.records ?? []).length,
    funders: (s.proposals?.funders ?? []).length, proposals: (s.proposals?.records ?? []).length,
    people: { organisation: logins.filter((l) => typeOf(l.role) === "organisation").length, partner: logins.filter((l) => typeOf(l.role) === "partner").length, funder: logins.filter((l) => typeOf(l.role) === "funder").length },
    lastSignIn: logins.map((l) => l.lastSignIn ?? "").sort().pop() ?? "",
  };
}

// The totals across organisations: every count added up, the latest sign-in kept.
export function totalsOf(list: OrgMetrics[]): OrgMetrics {
  const sum = (f: (m: OrgMetrics) => number) => list.reduce((t, m) => t + f(m), 0);
  return {
    gifts: sum((m) => m.gifts), recurring: sum((m) => m.recurring), assigned: sum((m) => m.assigned), complete: sum((m) => m.complete),
    partners: sum((m) => m.partners), activePartners: sum((m) => m.activePartners), served: sum((m) => m.served),
    funders: sum((m) => m.funders), proposals: sum((m) => m.proposals),
    people: { organisation: sum((m) => m.people.organisation), partner: sum((m) => m.people.partner), funder: sum((m) => m.people.funder) },
    lastSignIn: list.map((m) => m.lastSignIn).sort().pop() ?? "",
  };
}

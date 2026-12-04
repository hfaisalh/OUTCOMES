/**
 * reps.ts
 *
 * What it does: the rep register (DECISIONS 504). A rep is a person who brings gifts in: a field representative
 * who collects a donor's money, or a call centre rep who enters the order. The register holds each rep the gifts
 * name, with a standing (Trusted or Caution) kept ready for the rules that will come later.
 * Who calls it: modules/00-platform/pickup.ts (filling the register from the gifts read) and app/setup/reps-card.ts (the list).
 * Depends on: nothing. Pure rules, no database, no UI.
 */

// --- The shape ---
export type RepStanding = "trusted" | "caution";
export const REP_STANDINGS: RepStanding[] = ["trusted", "caution"];
const LABELS: Record<RepStanding, string> = { trusted: "Trusted", caution: "Caution" };
export const standingLabel = (s: RepStanding): string => LABELS[s];

export interface Rep {
  id: string; // the rep's contact ID in the CRM. A rep is a contact there, never a typed name
  name: string; // a display name only. No phone, email or address is kept (privacy)
  standing: RepStanding;
  firstSeen: string; // the day the first gift naming this rep was read, YYYY-MM-DD
}

// What the register needs from a gift line. A line with no rep leaves both blank: not every gift comes through a rep.
export interface RepOnLine { repId?: string; repName?: string }

export const MAX_REPS = 5000;

// --- The standing ---
/**
 * Rule (DECISIONS 504): every rep is Trusted for now. Caution is part of the structure but cannot be chosen
 * until its rules are agreed (what a cautioned rep's gifts wait for). Turn this on when they are built.
 */
export const CAUTION_OPEN = false;
export const mayChoose = (standing: RepStanding): boolean => standing === "trusted" || CAUTION_OPEN;
/** The standing that applies to a rep today. A saved Caution counts only once Caution is open. */
export const standingOf = (rep: Pick<Rep, "standing"> | undefined): RepStanding => (rep && rep.standing === "caution" && CAUTION_OPEN ? "caution" : "trusted");

// --- Filling the register ---
/**
 * Rule: a rep enters the register when a gift arrives carrying the rep's contact ID. A name with no ID is not a rep
 * record, so two spellings of one name can never make two reps.
 * Rule: a new rep starts Trusted. A rep already there keeps their standing and first day; only the name follows the CRM.
 */
export function repsSeen(reps: readonly Rep[] | undefined, lines: readonly RepOnLine[], today: string): { reps: Rep[]; changed: boolean } {
  const byId = new Map((reps ?? []).map((r) => [r.id, r]));
  let changed = false;
  for (const l of lines) {
    const id = (l.repId ?? "").trim().slice(0, 60);
    if (id === "") continue;
    const name = (l.repName ?? "").trim().slice(0, 80);
    const have = byId.get(id);
    if (!have) {
      if (byId.size >= MAX_REPS) continue;
      byId.set(id, { id, name, standing: "trusted", firstSeen: today });
      changed = true;
    } else if (name !== "" && have.name !== name) {
      byId.set(id, { ...have, name });
      changed = true;
    }
  }
  return { reps: [...byId.values()], changed };
}

/** The rep a gift names, from the register. Undefined when the gift has no rep or the rep is not registered. */
export const repOfLine = (reps: readonly Rep[] | undefined, line: RepOnLine): Rep | undefined => (line.repId ? (reps ?? []).find((r) => r.id === line.repId) : undefined);

/** The list as people read it: by name, then by ID. */
export const sortedReps = (reps: readonly Rep[] | undefined): Rep[] => [...(reps ?? [])].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

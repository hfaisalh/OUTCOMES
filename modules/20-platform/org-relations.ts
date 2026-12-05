/**
 * org-relations.ts
 *
 * What it does: whether an organisation is internal or external to the group that runs this OUTCOMES (DECISIONS 501).
 * Who calls it: the platform console's requests (modules/00-platform/signin-handler.ts), the making of a super partner's organisation
 * (modules/00-platform/super-handler.ts), and the screens that show or ask it (app/platform/platform-page.ts, app/super/partner-block.ts).
 * Depends on: nothing. Pure: a value in, an answer out.
 *
 * Rules (from Faisal, 04/12/26):
 * - Rule: Internal is one of our own offices or sister organisations. We manage it, and it may share what the group shares (its CRM, later).
 * - Rule: External is another organisation that stands alone: its own people, its own data, nothing shared with it.
 * - Rule: an organisation with nothing saved is External. Sharing is given on purpose, never by default.
 * - Rule: the choice is made when the organisation is made, in the same window, never by a switch found afterwards in its settings.
 * - Rule: only an internal organisation may make another internal one. Otherwise any organisation could give itself into the group.
 *   The OUTCOMES platform administrator may set either, for any organisation.
 */

export type OrgRelation = "internal" | "external";
export const ORG_RELATIONS: { id: OrgRelation; label: string; what: string }[] = [
  { id: "internal", label: "Internal", what: "one of our own offices or sister organisations, managed by us" },
  { id: "external", label: "External", what: "another organisation that stands alone" },
];
export const relationLabel = (r: OrgRelation | undefined): string => ORG_RELATIONS.find((x) => x.id === relationOf(r))!.label;

/** What was saved or asked for, read safely. Anything that is not "internal" is External. */
export const relationOf = (value: unknown): OrgRelation => (value === "internal" ? "internal" : "external");

/** "" when an organisation of relation `maker` may make one of relation `wanted`, else why not. */
export function mayMake(maker: OrgRelation | undefined, wanted: OrgRelation): string {
  if (wanted === "internal" && relationOf(maker) !== "internal") return "Only an internal organisation can make another internal one. Make it External, or ask the Amal Platform administrator.";
  return "";
}

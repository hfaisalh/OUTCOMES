/**
 * gift-cells.ts
 *
 * What it does: the small pieces of a gift row: the project, the item icon, the plan with no end shown as the infinity sign (DECISIONS 119) and the symbols with their plain-words tooltips (DECISIONS 78).
 * Who calls it: app/gifts/gifts-page.ts, gift-data.ts, gift-detail.ts and the register pages (icon, SYMBOL).
 * Depends on: app/shared/symbols.ts and app/shared/icons.ts.
 */

import { SYM } from "../shared/symbols";
import { iconHtml, itemIcon } from "../shared/icons";
import { type GiftRow } from "../../modules/04b-commitments/gifts";
import { esc, type View } from "../shared/pages";
import { LEGACY_TEXT, heldText } from "./gift-data";

// Rule (DECISIONS 108): the project the donor chose in the CRM. A gift with no project (blank, or the CRM's Where Needed Most) is shown quietly. It is not a general fund: it is for its own item (DECISIONS 157).

// Rule (DECISIONS 119): a plan with no end is shown as the infinity sign, with the words in a tooltip.
export const INFINITY = `<span class="inf" title="Continues until cancelled" aria-label="Continues until cancelled">\u221E</span>`;
export const countText = (count: string): string => (/indefinite/i.test(count) || count === "" ? INFINITY : esc(count));
export const projectCell = (name: string, cause = ""): string => {
  const general = name === "" || /^where needed most$/i.test(name.trim());
  if (!general) return esc(name);
  // A gift with no project shows its cause instead (Water for All, Orphan Care), quietly. With no cause either, a dash.
  // When the cause itself is Where Most Needed, it says No project, since the item still says what the gift is for.
  if (/^where (most|needed)/i.test(cause.trim())) return `<span class="muted" title="${esc(cause)}. No project was chosen: the gift is for its item">No project</span>`;
  return cause ? `<span class="muted">${esc(cause)}</span>` : `<span class="muted">\u2013</span>`;
};

// The icon of a gift's item (DECISIONS 107): the one chosen, else a suggestion from its name, else its outcome type's icon.
export const giftIcon = (v: View, g: GiftRow, size: "sm" | "lg" = "sm"): string => iconHtml(itemIcon(g.itemId, g.itemName, v.itemIcons, (v.outcomeTypes ?? []).find((t) => g.frameworkId !== "" && t.frameworkIds.includes(g.frameworkId))?.icon ?? ""), g.itemName, size);


// Symbols (DECISIONS 78). Each has a plain-words tooltip, and the window says it all in words.
export const SYMBOL = { manual: SYM.manual, recurring: SYM.recurring, one: SYM.one, unlinked: `${SYM.recurring}?`, excluded: SYM.excluded, ok: SYM.ok, unrouted: SYM.unrouted, look: SYM.look, review: SYM.review, waiting: SYM.waiting, info: SYM.info };
export const icon = (cls: string, glyph: string, tip: string) => `<span class="gi ${cls}" role="img" title="${esc(tip)}" aria-label="${esc(tip)}">${glyph}</span>`;
export const PLAN_ICON: Record<string, [string, string]> = { paused: [SYM.paused, "Plan paused"], cancelled: [SYM.cancelled, "Plan cancelled"], past_due: [SYM.pastDue, "Plan past due"], pending: [SYM.pending, "Plan pending"], completed: [SYM.completed, "Plan completed"] };

export const legacyIcon = icon("warn", SYM.legacy, LEGACY_TEXT); // the same helper and size as every other icon in the cell, so they line up
// Held by a rep (DECISIONS 464): shown beside the gift while the money is not banked. It goes by itself when the status changes.
export const heldIcon = (g: GiftRow): string => icon("rec", SYM.heldByRep, heldText(g));
export const kindIcon = (g: GiftRow): string =>
  g.kind === "recurring" ? icon("rec", SYMBOL.recurring, "Recurring gift")
  : g.kind === "unlinked" ? icon("rec warn", SYMBOL.unlinked, "Recurring, but the CRM did not link it to a subscription")
  : g.kind === "excluded" ? icon("off", SYMBOL.excluded, "Excluded payment")
  : icon("one", SYMBOL.one, "One payment");

// The status symbols of one gift: only what is not normal is shown, so a clean row has just a tick.
export function statusIcons(g: GiftRow): string {
  if (g.kind === "excluded") return "";
  const out: string[] = [];
  if (g.unrouted) out.push(icon("warn", SYMBOL.unrouted, "Unrouted: choose its workflow"));
  if (g.inReview) out.push(icon("warn", SYMBOL.review, "Held for review: it changed in the CRM"));
  if (g.needsLook) out.push(icon("warn", SYMBOL.look, g.notes.filter((n) => !n.resolved).map((n) => n.text).join(". ") || "Needs a look"));
  const p = PLAN_ICON[g.planStatus];
  if (p) out.push(icon("muted", p[0], p[1]));
  // An orange tick means a person changed something manually, so the gift may no longer match the CRM exactly (DECISIONS 88).
  if (out.length === 0 && g.adjustments.length > 0) return icon("manual", SYMBOL.ok, `Ready, with manual changes that the CRM does not know about: ${g.adjustments.join("; ")}`);
  return out.length > 0 ? out.join("") : icon("good", SYMBOL.ok, g.notes.some((n) => n.resolved) ? "Ready. What needed a look is resolved." : "Ready");
}

/**
 * level-icons.ts
 *
 * What it does: shows a level of an area of the work (None, View, Edit, Delete; DECISIONS 435) as three small icons, an eye, a pencil and a bin, lit up to the level held, with the level in words for a hover and for a screen reader.
 * Who calls it: the Access panel of a person (app/users/access-panel.ts). The role screen draws its own pressable icons (app/platform/privileges-page.ts) with the same icons and colours.
 * Depends on: the icons of square-button.ts and the level words of modules/30-privileges/areas.ts. Pure: a level in, HTML out. Not pressable: it only shows.
 */

import { LEVEL_WORDS, STEPS, type AreaLevel, type AreaStep } from "../../modules/30-privileges/areas";
import { SQUARE_ICONS } from "./square-button";

const ICON: Record<AreaStep, keyof typeof SQUARE_ICONS> = { view: "eye", edit: "pencil", delete: "bin" };

export function levelIconsHtml(level: AreaLevel): string {
  const at = STEPS.indexOf(level as AreaStep);
  return `<span class="lv-icons" role="img" aria-label="${LEVEL_WORDS[level]}" title="${LEVEL_WORDS[level]}">${STEPS.map((st, i) => `<span class="lv-ic${i <= at ? " on" : ""}${st === "delete" ? " del" : ""}">${SQUARE_ICONS[ICON[st]]}</span>`).join("")}</span>`;
}

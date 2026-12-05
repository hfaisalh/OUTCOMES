/**
 * avatar.ts
 *
 * What it does: draws the small round picture of a person or an organisation (DECISIONS 535): the picture when there is one, otherwise its initials on a colour worked out from its name.
 * Who calls it: the account menu (app/org-menu.ts, app/draw/shell-html.ts), the Users page and the photo window. Depends on: modules/43-pictures (initials and colour). Pure: values in, HTML out.
 *
 * Rules:
 * - Rule: the circle is decoration beside a name that is always written out, so it is hidden from a screen reader.
 * - Rule: a picture is only ever a checked data URL kept with the record, never an address fetched from elsewhere.
 */

import { initialsOf, toneOf } from "../../modules/43-pictures/picture";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// `size`: sm (24px, in a list or menu), md (32px), lg (72px, in a profile window).
export function avatar(name: string, picture: string | undefined, size: "sm" | "md" | "lg" = "sm"): string {
  const safe = picture && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(picture) ? picture : "";
  return safe ? `<span class="av av-${size}" aria-hidden="true"><img src="${safe}" alt=""></span>` : `<span class="av av-${size} av-t${toneOf(name)}" aria-hidden="true">${esc(initialsOf(name))}</span>`;
}

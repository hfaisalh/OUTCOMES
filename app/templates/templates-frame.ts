/**
 * templates-frame.ts
 *
 * What it does: works out how tall the preview frame should be for an email (DECISIONS 351), so the whole email shows without scrolling inside the frame. The frame is sandboxed with nothing allowed, so the page cannot ask the email how tall it is; the height is estimated from what the email holds: its lines of text, its pictures, buttons, notes and bars.
 * Who calls it: templates-preview.ts. Depends on: nothing. Pure: the merged HTML and the width in, a height in pixels out.
 * Data flow: the merged HTML in; the text is counted in lines for the width, the extras are added, and a safety margin is kept.
 *
 * Rules:
 * - Rule: the estimate is always a little more than the email needs, never less, so nothing is cut off. A test measures the nine starters in a real browser and keeps the estimate within that.
 * - Rule: the estimate is only for the preview. A longer email than guessed simply scrolls inside the frame.
 */

// Measured against the starters in a real browser: about 68 characters fit on a line at the desktop width and 40 at the mobile width.
const PER_LINE = { desktop: 68, mobile: 40 };
const BASE = { desktop: 110, mobile: 160 }; // the page padding, the heading and the footer, with a margin of 40
const LINE = 25, PARAGRAPH = 16, PICTURE = 186, BUTTON = 30, NOTE = 30, BAR = 26;

export function frameHeight(html: string, width: "desktop" | "mobile"): number {
  const body = html.replace(/<style[\s\S]*?<\/style>/gi, "");
  const count = (re: RegExp): number => (body.match(re) ?? []).length;
  const lines = body.replace(/<\/tr>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").split("\n").map((l) => l.trim()).filter((l) => l !== "");
  const wrapped = lines.reduce((n, l) => n + Math.ceil(l.length / PER_LINE[width]), 0);
  const h = BASE[width] + wrapped * LINE + lines.length * PARAGRAPH + count(/<img\b/gi) * PICTURE + count(/class="tp-btn"/g) * BUTTON + count(/class="tp-note"/g) * NOTE + count(/class="tp-fill"/g) * BAR;
  return Math.min(1800, Math.max(320, Math.round(h / 10) * 10));
}

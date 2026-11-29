/**
 * templates-frame.test.ts
 *
 * What it does: tests the height estimate of the preview frame (DECISIONS 351) against heights measured in a real browser for each starter template, at the desktop and the mobile width, with every section off and every section on: the estimate must never be less than the email needs, and never far more.
 * Who calls it: vitest. Depends on: templates-frame.ts, the starters and the renderer. Invented data only. The measured heights were taken 29/11/26 with headless Chrome, the email in a frame 640 and 360 pixels wide.
 */
import { describe, expect, it } from "vitest";
import { CONDITIONS, sampleValues } from "../../modules/22-templates/fields";
import { renderTemplate } from "../../modules/22-templates/render";
import { STARTERS } from "../../modules/22-templates/starters/index";
import { knownOf } from "../../modules/22-templates/validate";
import { frameHeight } from "./templates-frame";

// [starter key, all sections on, frame width, measured height in pixels]
const MEASURED: [string, boolean, number, number][] = [
  ["sponsorship-report", false, 640, 528],
  ["sponsorship-report", true, 640, 936],
  ["delivered-report", false, 640, 526],
  ["delivered-report", true, 640, 776],
  ["milestone-report", false, 640, 523],
  ["milestone-report", true, 640, 772],
  ["activity-report", false, 640, 456],
  ["activity-report", true, 640, 706],
  ["missed-payment", false, 640, 419],
  ["missed-payment", true, 640, 419],
  ["sponsorship-released", false, 640, 462],
  ["sponsorship-released", true, 640, 462],
  ["renewal-invitation", false, 640, 446],
  ["renewal-invitation", true, 640, 446],
  ["feedback-request", false, 640, 446],
  ["feedback-request", true, 640, 446],
  ["invitation-to-continue", false, 640, 446],
  ["invitation-to-continue", true, 640, 446],
  ["sponsorship-report", false, 360, 622],
  ["sponsorship-report", true, 360, 1106],
  ["delivered-report", false, 360, 620],
  ["delivered-report", true, 360, 919],
  ["milestone-report", false, 360, 617],
  ["milestone-report", true, 360, 867],
  ["activity-report", false, 360, 526],
  ["activity-report", true, 360, 800],
  ["missed-payment", false, 360, 542],
  ["missed-payment", true, 360, 542],
  ["sponsorship-released", false, 360, 585],
  ["sponsorship-released", true, 360, 585],
  ["renewal-invitation", false, 360, 518],
  ["renewal-invitation", true, 360, 518],
  ["feedback-request", false, 360, 493],
  ["feedback-request", true, 360, 493],
  ["invitation-to-continue", false, 360, 493],
  ["invitation-to-continue", true, 360, 493],
];

const PHOTO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="140"></svg>');
const merged = (key: string, on: boolean): string => renderTemplate(STARTERS.find((s) => s.key === key)!.html, knownOf([]), { values: { ...sampleValues(), beneficiary_photo: PHOTO }, flags: Object.fromEntries(CONDITIONS.map((c) => [c.id, on])) }).text;

describe("the height of the preview frame", () => {
  it.each(MEASURED)("%s, sections on: %s, %d wide: never less than the %d pixels it needs, and not far more", (key, on, width, needed) => {
    const h = frameHeight(merged(key, on), width === 640 ? "desktop" : "mobile");
    expect(h).toBeGreaterThanOrEqual(needed);
    expect(h).toBeLessThan(needed + 150);
  });

  it("stays between 320 and 1800, whatever is pasted", () => {
    expect(frameHeight("<p>Hi</p>", "desktop")).toBe(320);
    expect(frameHeight("<p>" + "word ".repeat(5000) + "</p>", "mobile")).toBe(1800);
  });
});

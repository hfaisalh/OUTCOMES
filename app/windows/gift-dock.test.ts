/**
 * gift-dock.test.ts
 *
 * What it does: checks when a gift opens as a side panel and when as a pop-up (DECISIONS 495).
 * Who calls it: npm test. Depends on: gift-dock.ts.
 */

import { describe, expect, it } from "vitest";
import { DOCK_FROM, docksAt } from "./gift-dock";

describe("where a gift opens", () => {
  it("is a side panel on the Gifts page when the screen is wide enough for the list and the gift", () => {
    expect(docksAt("work-orders", DOCK_FROM, "app")).toBe(true);
    expect(docksAt("work-orders", 1728, "app")).toBe(true);
  });
  it("is the pop-up on a narrower screen, on any other page, and for a partner", () => {
    expect(docksAt("work-orders", DOCK_FROM - 1, "app")).toBe(false);
    expect(docksAt("assignment", 1728, "app")).toBe(false);
    expect(docksAt("work-orders", 1728, "partner")).toBe(false);
  });
});

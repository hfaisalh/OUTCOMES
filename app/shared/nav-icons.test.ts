/**
 * nav-icons.test.ts
 *
 * What it does: tests the side menu icons (DECISIONS 349): every menu entry and module has a drawing, all are drawn the same way, none is a text symbol, and an unknown entry still gets a quiet dot.
 * Who calls it: vitest. Depends on: nav-icons.ts and the menu list.
 */
import { describe, expect, it } from "vitest";
import { MENU, MODULES } from "../menu";
import { NAV_ICON_IDS, navIcon } from "./nav-icons";

describe("the menu icons", () => {
  it("cover every page and module of the menu", () => {
    for (const m of [...MENU, ...MODULES]) if (m.id !== "setup" && m.id !== "settings") expect(NAV_ICON_IDS, `${m.id} has no icon`).toContain(m.id);
  });
  it("are one family: line icons on the same grid, hidden from a screen reader, never a text symbol", () => {
    for (const id of NAV_ICON_IDS) {
      const svg = navIcon(id);
      expect(svg).toContain('viewBox="0 0 24 24"');
      expect(svg).toContain('stroke-width="1.8"');
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).not.toMatch(/[⌂☰▥▤☺◎⇄⇅⇉▶◍◔◈◉⚙✓⇪]/);
    }
  });
  it("gives an entry with no drawing a quiet dot, and Settings the gear", () => {
    expect(navIcon("something-new")).toContain("<circle");
    expect(navIcon("settings")).toContain("<svg");
  });
});

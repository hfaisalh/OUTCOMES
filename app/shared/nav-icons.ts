/**
 * nav-icons.ts
 *
 * What it does: the icons of the side menu and the Settings menu (DECISIONS 349). One set of line icons on a 24 pixel grid, all drawn the same way (a 1.8 stroke, round ends, no fill), so the menu reads as one family. They replaced a mix of text symbols (a hatched square, a smiley face, a bullseye) that looked different from each other and from the rest of the app.
 * Who calls it: app/main.ts, for each side menu entry and each Settings page. Depends on: nothing. Pure: it returns an SVG string.
 * Rule: an icon beside words is only decoration, so it is hidden from a screen reader. The words carry the meaning.
 */

import { ICON_SETTINGS } from "./icons";

const p = (d: string): string => `<path d="${d}"/>`;
// The drawings, by the id of the menu entry (a page, or a module that holds several pages).
const DRAW: Record<string, string> = {
  home: p("M3 11l9-8 9 8") + p("M5 10v10h14V10") + p("M10 20v-6h4v6"),
  "work-orders": p("M4 10h16v10H4z") + p("M2 7h20v3H2z") + p("M12 7v13") + p("M12 7C10.5 3.5 6.5 3.5 7.5 6S11.5 7.5 12 7z") + p("M12 7c1.5-3.5 5.5-3.5 4.5-1S12.5 7.5 12 7z"),
  proposals: p("M7 3h7l5 5v13H7z") + p("M14 3v5h5") + p("M10 13h6M10 17h4"), // a document with lines: a proposal (DECISIONS 414)
  projects: p("M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"),
  partners: p("M4 21V6l8-3 8 3v15") + p("M9 21v-4h6v4") + p("M9 9h2M13 9h2M9 13h2M13 13h2"),
  beneficiaries: `<circle cx="9" cy="8" r="3"/>` + p("M3 20v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1") + p("M16 5.2a3 3 0 0 1 0 5.6") + p("M18 15.3a4 4 0 0 1 3 3.7v1"),
  "outcome-records": `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>`,
  allocation: p("M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"),
  allocate: p("M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"),
  assignment: p("M4 12h14M12 6l6 6-6 6"),
  confirmation: `<circle cx="12" cy="12" r="9"/>` + p("M8 12.5l2.7 2.7L16 9.5"),
  progress: p("M3 12h4l3-8 4 16 3-8h4"),
  "outcome-list": p("M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"),
  dashboard: p("M3 3h8v8H3zM13 3h8v5h-8zM13 11h8v10h-8zM3 14h8v7H3z"),
  governance: `<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>`, "gov-profile": `<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>`, "gov-relations": `<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>`, "gov-mous": `<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>`, "gov-files": `<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>`, "gov-protocol": `<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>`, "gov-mandates": `<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>`, "gov-calls": `<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>`, // the scales: Governance (DECISIONS 515)
  data: `<ellipse cx="12" cy="6" rx="8" ry="3"/>` + p("M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6") + p("M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"),
  "data-feed": p("M12 4v12M7 11l5 5 5-5M4 20h16"),
  "data-store": p("M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"),
  "data-files": p("M12 16V4M7 9l5-5 5 5M4 20h16"),
  communications: p("M22 2L11 13") + p("M22 2l-7 20-4-9-9-4z"),
  templates: p("M3 6h18v12H3z") + p("M3 7l9 7 9-7"),
  audit: p("M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z") + p("M14 3v5h5") + p("M9 14l2 2 4-4"),
  sources: p("M12 3l9 5-9 5-9-5z") + p("M3 13l9 5 9-5"),
  attention: `<circle cx="12" cy="12" r="9"/>` + p("M12 7.5v5M12 16v.01"),
  workflows: `<rect x="3" y="4" width="6" height="6" rx="1"/><rect x="15" y="14" width="6" height="6" rx="1"/>` + p("M6 10v3a2 2 0 0 0 2 2h7"),
  rules: p("M9 6h12M9 12h12M9 18h12") + p("M3.5 6l1.2 1.2L7 4.8M3.5 12l1.2 1.2L7 10.8M3.5 18l1.2 1.2L7 16.8"),
  benefits: p("M21 8l-9-5-9 5v8l9 5 9-5z") + p("M3 8l9 5 9-5M12 13v8"),
  users: `<circle cx="12" cy="8" r="4"/>` + p("M4 21a8 8 0 0 1 16 0"),
  testing: p("M9 6h11M9 12h11M9 18h11") + p("M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"), // a ticked list: the sandbox's testing checklist (DECISIONS 510)
};

// The icon for a menu entry, or a plain dot for one that has no drawing yet, so a new entry never shows a stray character.
export function navIcon(id: string): string {
  if (id === "setup" || id === "settings") return ICON_SETTINGS.replace("<svg ", '<svg width="20" height="20" ');
  const d = DRAW[id] ?? `<circle cx="12" cy="12" r="2"/>`;
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}
export const NAV_ICON_IDS = Object.keys(DRAW);

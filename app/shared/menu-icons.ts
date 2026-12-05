/**
 * menu-icons.ts
 *
 * What it does: the small line icons of the account menu (DECISIONS 535): one beside each item that is not an organisation, so the menu reads like the account menus people already know.
 * Who calls it: app/org-menu.ts and app/draw/shell-html.ts. Depends on: nothing. Pure: a name in, an SVG out.
 *
 * Rules:
 * - Rule: an icon is decoration beside a written label, so it is hidden from a screen reader.
 */

const svg = (inner: string): string => `<svg class="mi" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const MENU_ICONS = {
  platform: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  photo: svg('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>'),
  rows: svg('<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>'),
  key: svg('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>'),
  signOut: svg('<path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4"/><path d="M15 8l4 4-4 4M19 12H9"/>'),
  swap: svg('<path d="M7 7h13l-3-3M17 17H4l3 3"/>'),
  signIn: svg('<path d="M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4"/><path d="M10 8l4 4-4 4M14 12H4"/>'),
} as const;

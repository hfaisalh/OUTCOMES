/**
 * square-button.ts
 *
 * What it does: the small square icon buttons of a row (DECISIONS 421): pause, resume, reset password and delete. Each has an icon, a hover label and a screen-reader name, and delete is marked as dangerous. One component, so every list of people looks and works the same.
 * Who calls it: app/users/users-page.ts and app/shared/people-card.ts. Depends on: esc. Pure: strings in, HTML out.
 */

import { esc } from "./pages";

export const SQUARE_ICONS = {
  pause: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  resume: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>`,
  key: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`,
  pencil: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>`,
  bin: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>`,
} as const;

// One button. `attr` is the data attribute that names the action (data-user or data-action); `extra` adds more attributes.
export function squareButton(attr: string, action: string, label: string, icon: keyof typeof SQUARE_ICONS, email: string, extra = ""): string {
  return `<button type="button" class="us-sq${icon === "bin" ? " danger" : ""}" ${attr}="${esc(action)}" data-email="${esc(email)}" title="${esc(label)}" aria-label="${esc(label)}"${extra}>${SQUARE_ICONS[icon]}</button>`;
}

// The three buttons of one person: pause or resume, reset password, delete.
export function personButtons(attr: string, prefix: string, email: string, on: boolean): string {
  const p = prefix === "" ? "" : `${prefix}-`;
  return `${on ? squareButton(attr, `${p}${prefix === "" ? "toggle" : "active"}`, "Pause: they cannot sign in until resumed", "pause", email, ' data-on="1"') : squareButton(attr, `${p}${prefix === "" ? "toggle" : "active"}`, "Resume: they can sign in again", "resume", email, ' data-on="0"')}${squareButton(attr, `${p}reset-open`, "Reset password: set a temporary one", "key", email)}${squareButton(attr, `${p}remove`, "Delete this person", "bin", email)}`;
}

/**
 * gift-dock.ts
 *
 * What it does: the rule for where a gift opens (DECISIONS 495): as a side panel beside the list, or as a pop-up over the page.
 * Who calls it: app/windows/gift-window.ts. Depends on: nothing. Pure, so it can be tested without a page.
 *
 * Rule: a side panel only on the Gifts page, for staff, on a screen wide enough to show the list and the gift together. Everywhere else, the pop-up.
 */

export const DOCK_FROM = 1400; // the narrowest screen, in pixels, on which a list and a gift fit side by side
export const docksAt = (page: string, width: number, gate: string): boolean => page === "work-orders" && gate === "app" && width >= DOCK_FROM;

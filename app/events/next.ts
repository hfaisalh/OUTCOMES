/**
 * next.ts
 *
 * What it does: the marker a click helper returns when it did not handle the click, so the next helper is asked.
 * Who calls it: app/events/page-clicks.ts and the helpers beside it.
 * Depends on: nothing.
 */

export const NEXT = Symbol("next"); // a helper that falls through returns this; any other return means the click was handled

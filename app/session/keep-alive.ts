/**
 * keep-alive.ts
 *
 * What it does: counts a person's clicks and typing as activity (DECISIONS 413). The server renews the session on every request; this makes sure someone who works a long time on one screen without saving (a long form, reading a list) is not signed out either.
 * Who calls it: loaded by app/main.ts. Depends on: app/state.ts (whether someone is signed in).
 * Data flow: a click, tap or key press -> at most once every 5 minutes, a light GET of /api/me -> the server answers with a renewed session cookie.
 *
 * Rule: only the person's own actions count. Nothing runs on a timer, so a screen left open and untouched still signs out after an hour.
 */

import { state } from "../state";

const EVERY_MS = 5 * 60 * 1000;
let last = Date.now();

function touch(): void {
  if (!state.live() || Date.now() - last < EVERY_MS) return;
  last = Date.now();
  void fetch("/api/me", { credentials: "same-origin" }).catch(() => undefined); // the answer is not needed: the renewed cookie comes with it
}

for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, touch, { passive: true, capture: true });

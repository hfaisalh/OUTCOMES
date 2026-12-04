/**
 * boot.ts
 *
 * What it does: what happens once, when the page opens: the demo feed is read, the address is tidied, and the session is checked, so the person lands on the sign-in, the password screen, the console, the partner home or the app.
 * Who calls it: app/main.ts, once, after the first listeners are installed.
 * Depends on: app/state.ts, app/session/live.ts, app/draw/draw.ts, app/shared/api.ts and app/platform/platform-events.ts.
 */

import { fetchMe } from "../shared/api";
import { loadPlatform } from "../platform/platform-events";
import { signinNote } from "../shared/pages";
import { state } from "../state";
import { refresh, enterPartner, enterFunder, enterLive } from "./live";
import { draw } from "../draw/draw";
import { forgetOrgChoice, offerOrgChoice } from "./org-chooser";

export function boot(): void {
  refresh();
  state.message = "";
  // After the sign-in form was sent with a wrong email or password the address says so. Show it, then tidy the address.
  const loc = (globalThis as { location?: { search: string; pathname: string } }).location;
  const wantsDemo = new URLSearchParams(loc?.search ?? "").get("demo") === "1"; // read before the address is tidied
  if (loc) {
    state.ownerNote = signinNote(loc.search);
    if (loc.search !== "") (globalThis as { history?: { replaceState(a: null, b: string, c: string): void } }).history?.replaceState(null, "", loc.pathname);
  }
  // In a browser nothing is shown until the session is checked. Without one the sign-in screen appears, unless the demo was asked for (?demo=1).
  if (loc && !wantsDemo) state.gate = "checking";
  draw();
  // If the person arrived from the CRM there is a session: switch from demo to live data.
  void fetchMe().then((me) => {
    if (me?.mustChange) { state.me = me; state.gate = "password"; draw(); return undefined; } // a temporary password must be changed before anything else (DECISIONS 338)
    if (!me) forgetOrgChoice(); // signed out or timed out: the next sign-in asks again
    if (me) offerOrgChoice(me); // a person in several organisations is asked where to work, once for each sign-in (DECISIONS 483)
    if (me?.partner) return enterPartner(me);
    if (me?.funder) return enterFunder(me);
    if (me?.platform && me.org === "_platform") { state.me = me; state.gate = "platform"; draw(); return void loadPlatform(); } // the platform console (DECISIONS 336)
    if (me) { state.gate = "app"; return enterLive(me); }
    if (state.gate === "checking") { state.gate = "signin"; draw(); }
    return undefined;
  });
}

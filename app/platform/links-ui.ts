/**
 * links-ui.ts
 *
 * What it does: holds the screen state of the Links tab of the platform console (DECISIONS 436): the links and organisations as the server last sent them, the organisation chosen first in the form, and the last message or error.
 * Who calls it: platform-page.ts (to draw) and links-events.ts (to change it). Depends on: the state's shape in links-page.ts.
 * Data flow: the events fill it from the server's answers; the page reads it when drawn. It lives only in the browser and is never saved. It is its own file so the page can be drawn where there is no browser, as in the tests.
 */

import { noLinksUi } from "./links-page";

export const linksUi = noLinksUi();

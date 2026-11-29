/**
 * mapping.ts
 *
 * What it does: the Other sources page (field mapping). It lives in the shell and keeps its own state (DECISIONS 93).
 * Who calls it: app/draw/draw.ts (the page) and app/events/mapping-events.ts (its events).
 * Depends on: app/setup/mapping-controller.ts.
 */

import { createMapping } from "../setup/mapping-controller";
import { draw } from "./draw";

// The Other sources page (field mapping) lives in the shell and keeps its own state (DECISIONS 93).
export const mapping = createMapping(() => draw());

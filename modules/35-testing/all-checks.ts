/**
 * all-checks.ts
 *
 * What it does: the whole testing checklist in its order (DECISIONS 510): the groups of checks-setup.ts, then those of checks-work.ts.
 * Who calls it: the server (to know which checks exist) and the Testing checklist page. Depends on: the two lists.
 */

import type { Check, Group } from "./checks.js";
import { SETUP_GROUPS } from "./checks-setup.js";
import { WORK_GROUPS } from "./checks-work.js";

export const GROUPS: Group[] = [...SETUP_GROUPS, ...WORK_GROUPS];
export const ALL_CHECKS: Check[] = GROUPS.flatMap((g) => g.checks);

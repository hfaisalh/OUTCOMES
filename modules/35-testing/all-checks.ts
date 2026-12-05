/**
 * all-checks.ts
 *
 * What it does: the whole testing checklist in its order (DECISIONS 510): the groups of checks-setup.ts, then those of checks-work.ts.
 * Who calls it: the server (to know which checks exist) and the Testing checklist page. Depends on: the two lists.
 */

import type { Check, Group } from "./checks.js";
import { SETUP_GROUPS } from "./checks-setup.js";
import { GOVERNANCE_GROUPS } from "./checks-governance.js";
import { WORK_GROUPS } from "./checks-work.js";

// Rule: what can only be tried on Stage stays last, so Governance (DECISIONS 515) goes in before it.
export const GROUPS: Group[] = [...SETUP_GROUPS, ...WORK_GROUPS.slice(0, -1), ...GOVERNANCE_GROUPS, ...WORK_GROUPS.slice(-1)];
export const ALL_CHECKS: Check[] = GROUPS.flatMap((g) => g.checks);

/**
 * me.ts
 *
 * What it does: the /api/me endpoint. All the logic is in handleMe (modules/00-platform/handlers.ts).
 * Who calls it: the browser and, for the sign-in, the CRM. Depends on: _server.ts.
 */

import { handleMe } from "../modules/00-platform/handlers.js";
import { withMyOrgs } from "../modules/00-platform/one-person.js";
import { node } from "./_server.js";

export default node(withMyOrgs(handleMe));

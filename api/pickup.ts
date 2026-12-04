/**
 * pickup.ts
 *
 * What it does: the /api/pickup endpoint. All the logic is in handlePickup (modules/00-platform/handlers.ts).
 * Who calls it: the browser and, for the sign-in, the CRM. Depends on: _server.ts.
 */

import { handlePickup } from "../modules/00-platform/handlers.js";
import { withBackups } from "../modules/00-platform/backups.js";
import { withCrmCatalogue } from "../modules/00-platform/crm-catalogue.js";
import { withCrmConnection } from "../modules/00-platform/crm-connection.js";
import { node } from "./_server.js";

export default node(withBackups(withCrmCatalogue(withCrmConnection(handlePickup))));

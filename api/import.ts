/**
 * import.ts
 *
 * What it does: the /api/import endpoint. A catalogue on its own goes to catalogue-handler.ts (DECISIONS 450); everything else to handleImport (modules/00-platform/handlers.ts).
 * Who calls it: the browser. Depends on: _server.ts.
 */

import { handleImportOrCatalogue } from "../modules/00-platform/catalogue-handler.js";
import { node } from "./_server.js";

export default node(handleImportOrCatalogue);

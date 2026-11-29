/**
 * types.ts
 *
 * What it does: the shape of one starter template (DECISIONS 351): a key that never changes, a name, what it is for, who it suits, a subject and the HTML. The key is how a workflow finds its default (resolve.ts), so it is never renamed once shipped.
 * Who calls it: every starter file, index.ts and the code that picks a default. Depends on: validate.ts for the kind only. Pure: types only.
 */

import type { Kind } from "../validate.js";

export interface Starter {
  key: string; // stable, never renamed: workflows find their default by it
  name: string;
  kind: Kind; // report, reminder or feedback
  use: string; // what it is for, in a short plain sentence, shown on the Templates page
  subject: string;
  html: string;
}

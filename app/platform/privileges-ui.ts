/**
 * privileges-ui.ts
 *
 * What it does: the screen state of the Privileges tab of the platform console (DECISIONS 428): the roles whose privileges were changed (as the server last sent them), the account type being looked at, the role that is open, and the last message or error.
 * Who calls it: privileges-page.ts (to draw), privileges-events.ts (to change it) and platform-page.ts. Depends on: the types of modules/30-privileges.
 * Data flow: the events fill it from the server's answers; the page reads it when drawn. It lives only in the browser and is never saved.
 */

import type { AccountType } from "../../modules/30-privileges/catalogue";
import type { SavedPrivileges } from "../../modules/30-privileges/role-sets";

export interface PrivilegesUi {
  loaded: boolean;
  saved: SavedPrivileges;
  type: AccountType; // the account type shown
  open: string; // the id of the role whose privileges are open, "" for none
  message: string;
  error: string;
}

export const noPrivilegesUi = (): PrivilegesUi => ({ loaded: false, saved: {}, type: "organisation", open: "", message: "", error: "" });
export const privilegesUi: PrivilegesUi = noPrivilegesUi();

/**
 * privileges-ui.ts
 *
 * What it does: the screen state of the roles screen (DECISIONS 428, 430), used in two places: the Privileges tab of the platform console (the standard roles) and the Roles tab of Users (an organisation's own). It holds the saved layer being edited (as the server last sent it), the layer below it, the account type being looked at, the role that is open, whether the add form is open, and the last message or error.
 * Who calls it: privileges-page.ts (to draw), privileges-events.ts (to change it), platform-page.ts and app/users/users-page.ts. Depends on: the types of modules/30-privileges.
 * Data flow: the events fill it from the server's answers; the page reads it when drawn. It lives only in the browser and is never saved.
 */

import type { AccountType } from "../../modules/30-privileges/catalogue";
import type { SavedPrivileges } from "../../modules/30-privileges/role-sets";

export interface PrivilegesUi {
  scope: "platform" | "org"; // whose roles: the standard ones of every organisation, or one organisation's own
  loaded: boolean;
  saved: SavedPrivileges; // the layer being edited
  below: SavedPrivileges; // the layer under it: the platform's, when an organisation's roles are shown
  adding: boolean; // the add form is open
  type: AccountType; // the account type shown
  open: string; // the id of the role whose privileges are open, "" for none
  message: string;
  error: string;
}

export const noPrivilegesUi = (): PrivilegesUi => ({ scope: "platform", loaded: false, saved: {}, below: {}, adding: false, type: "organisation", open: "", message: "", error: "" });
export const privilegesUi: PrivilegesUi = noPrivilegesUi();

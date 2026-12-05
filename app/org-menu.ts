/**
 * org-menu.ts
 *
 * What it does: the "Organisation" part of the user menu for a platform administrator (DECISIONS 333): one button for each organisation, the one you are in marked, so you switch between them in one press without signing out and in again, as in the account menus of Microsoft and Google.
 * Each organisation has a small round picture beside its name: its mark (its logo made small) or its initials (DECISIONS 535).
 * Who calls it: app/main.ts, inside the user menu, only for a person the server says is a platform administrator (it sends `platform` and `orgs`). Depends on: nothing. Pure: it takes the list and returns HTML.
 * Data flow: a button carries the organisation in data-org. main.ts calls switchOrg (app/shared/api.ts), the server answers with a session for that organisation, and the page reloads into it. A test organisation shows its red badge once you are in it.
 */

import { avatar } from "./shared/avatar";
import { MENU_ICONS } from "./shared/menu-icons";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// `platform`: the person is a platform administrator, so the way to the console is offered. `labels`: each organisation's name. `marks`: its round picture. `kinds`: its kind ("test" is a sandbox).
// Rule (DECISIONS 537): an organisation is listed by the name people know it by. A platform administrator also sees its short code, small, because two organisations can carry one name.
// An organisation with no name yet is listed by its code.
export function orgMenu(orgs: string[] | undefined, current: string, platform = true, labels: Record<string, string> = {}, marks: Record<string, string> = {}, kinds: Record<string, string> = {}): string {
  if (!orgs || orgs.length === 0) return "";
  const here = current === "_platform";
  // Layout: Platform settings first (the way to the console), then one clearly headed list of organisations with a tick on the one you are in.
  const console_ = `<button class="item pm-console${here ? " on" : ""}" data-action="switch-org" data-org="_platform"${here ? ' aria-current="true"' : ""}>${MENU_ICONS.platform}Platform settings${here ? " (you are here)" : ""}</button>`;
  const sandbox = (o: string): boolean => (kinds[o] !== undefined ? kinds[o] === "test" : /sandbox|test/i.test(o));
  const list = orgs.map((o) => {
    const name = labels[o] ?? o, code = platform && name !== o ? `<span class="pm-code">${esc(o)}</span>` : "";
    return `<button class="item pm-org${o === current ? " on" : ""}" data-action="switch-org" data-org="${esc(o)}"${o === current ? ' aria-current="true"' : ""} title="${esc(name === o ? o : `${name} (${o})`)}">${avatar(name, marks[o])}<span class="pm-name">${esc(name)}${code}${o === current ? '<span class="sr-only"> (you are here)</span>' : ""}</span>${sandbox(o) ? '<span class="pm-tag">sandbox</span>' : ""}<span class="pm-tick" aria-hidden="true">${o === current ? "\u2713" : ""}</span></button>`;
  }).join("");
  return `${platform ? console_ : ""}<div class="popsec" role="presentation">${platform ? "Organisations" : "Your organisations"}</div>${list}`;
}

// What the top bar says about how the person came in. Rule: say the truth, never "from the CRM" for someone who typed an email and password.
export function signInLabel(me: { platform?: boolean; email?: string; org?: string; orgs?: string[]; orgLabels?: Record<string, string> }): string {
  if (me.platform) return me.org ? `Platform administrator · ${me.org}` : "Platform administrator"; // which organisation, since two can carry the same name (DECISIONS 401)
  if (me.email && me.orgs && me.orgs.length > 1) return `${me.orgLabels?.[me.org ?? ""] ?? me.org ?? ""} · 1 of your ${me.orgs.length} organisations, switch in your account menu`; // DECISIONS 473
  return me.email ? "Signed in with email and password" : "Signed in from the CRM";
}

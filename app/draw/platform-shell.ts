/**
 * platform-shell.ts
 *
 * What it does: the platform console's own screen (DECISIONS 336), outside any organisation: a top bar with the account menu (switch organisation, sign out) over the console.
 * Who calls it: app/draw/draw.ts, when the person is a platform administrator in the console.
 * Depends on: app/state.ts, app/org-menu.ts and app/platform/platform-page.ts.
 */

import { avatar } from "../shared/avatar";
import { MENU_ICONS } from "../shared/menu-icons";
import { type Me } from "../shared/api";
import { orgMenu } from "../org-menu";
import { platformPage } from "../platform/platform-page";
import { platformUi } from "../platform/platform-events";
import { esc } from "../shared/pages";
import { state } from "../state";
import { buildLabel } from "./build-label";

// The platform console (DECISIONS 336): the platform administrator's own screen, outside any organisation. A top bar with the account menu (switch organisation, sign out) over the console.
const ICON_USER_P = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`;
export function platformShellHtml(me: Me): string {
  const menu = state.topMenu === "user" ? `<div class="pop" role="menu"><div class="pophead pm-who">${avatar(me.name, me.photo, "md")}<div><div class="pm-me">${esc(me.name)}</div><div class="muted">Platform administrator</div></div></div>${orgMenu(me.orgs, "_platform", true, me.orgLabels, me.orgMarks, me.orgKinds)}<div class="popsep" role="presentation"></div>${me.email ? `<button class="item" data-action="profile-photo">${MENU_ICONS.photo}Profile photo</button>` : ""}<button class="item" data-action="sign-out">${MENU_ICONS.signOut}Sign out</button></div>` : "";
  const person = `<span class="popwrap"><button class="iconbtn${state.topMenu === "user" ? " on" : ""}" data-menu="user" title="${esc(me.name)}" aria-label="Your account" aria-expanded="${state.topMenu === "user"}">${me.photo ? avatar(me.name, me.photo, "md") : ICON_USER_P}</button>${menu}</span>`;
  return `<a class="skip" href="#main">Skip to the page</a><div class="pfshell"><header class="top"><span class="brand-inline"><img class="brand-mark" src="/brand/mark-light.svg" alt="" width="26" height="26"> AMAL Platform</span><span class="badge-demo badge-platform">PLATFORM SETTINGS</span>
    <span class="ver" title="The version of this page. If it is not the latest, refresh the page.">${esc(buildLabel())}</span><div class="who">${person}</div></header>
    <main class="content pfmain" id="main" tabindex="-1">${platformPage(platformUi)}</main></div>`;
}

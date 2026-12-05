/**
 * shell-html.ts
 *
 * What it does: the frame around a page: the side menu (the journey of a gift, collapsible), the top bar with the settings and account menus, the module tabs and the page itself.
 * Who calls it: app/draw/draw.ts.
 * Depends on: app/state.ts, app/menu.ts, app/org-menu.ts, app/view-as-menu.ts and app/shared/.
 */

import { avatar } from "../shared/avatar";
import { MENU_ICONS } from "../shared/menu-icons";
import { ICON_SETTINGS } from "../shared/icons";
import { navIcon } from "../shared/nav-icons";
import { frameLists } from "../shared/list-frames";
import { viewAsMenu } from "../view-as-menu";
import { orgMenu, signInLabel } from "../org-menu";
import { DEMO_ROLES } from "../demo-data";
import { menuEntries } from "../menu";
import { esc } from "../shared/pages";
import { ICON_FIND } from "../quick-find/quick-find-window";
import { state } from "../state";
import { featureOn, permissions } from "../session/live";
import { view } from "../session/view";
import { buildLabel } from "./build-label";
import { densityOf } from "../shared/person-prefs";

export function appShellHtml(body: string): string {
  // Side menu (DECISIONS 66): the journey of a gift. A module is one entry and its pages are tabs above the page. Setup is behind the gear.
  const entries = menuEntries(permissions(), featureOn);
  const work = entries.filter((e) => e.section === "Work");
  const link = (e: (typeof entries)[number]) => `<a data-page="${(e.pages[0] as { id: string }).id}" class="${e.pages.some((p) => p.id === state.page) ? "on" : ""}" title="${esc(e.label)}" aria-label="${esc(e.label)}"><span class="ico">${navIcon(e.id)}</span><span class="lbl">${e.label}</span></a>`;
  const dataEntries = entries.filter((e) => e.section === "Data");
  const sections = `${work.length ? `<h4>Work</h4>${work.map(link).join("")}` : ""}${dataEntries.length ? `<h4>Data</h4>${dataEntries.map(link).join("")}` : ""}`;
  const setupEntry = entries.find((e) => e.section === "Set up");
  const current = entries.find((e) => e.pages.some((p) => p.id === state.page));
  const openCount = (state.live() ? state.attention : view().attention ?? []).filter((i) => i.status === "open").length;
  // Rule (DECISIONS 536): the gear holds this organisation's own settings only. The way to Platform settings is in the account menu, with the organisations, because it is a change of place, not a setting of this organisation.
  // Icon menus in the top bar (DECISIONS 92): settings (a gear) and the person (name, role and sign out). One opens at a time, and a click elsewhere closes it.
  const ICON_GEAR = ICON_SETTINGS.replace("<svg ", '<svg width="18" height="18" ');
  const ICON_USER = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`;
  const gear = setupEntry ? `<span class="popwrap"><button class="iconbtn${setupEntry.pages.some((p) => p.id === state.page) || state.topMenu === "settings" ? " on" : ""}" data-menu="settings" title="Settings" aria-label="Settings${openCount > 0 ? `, ${openCount} need attention` : ""}" aria-expanded="${state.topMenu === "settings"}">${ICON_GEAR}${openCount > 0 ? `<span class="dot" aria-hidden="true">${openCount}</span>` : ""}</button>${state.topMenu === "settings" ? `<div class="pop" role="menu"><div class="pophead">Settings</div>${setupEntry.pages.map((p) => `<a data-page="${p.id}" role="menuitem" class="${p.id === state.page ? "on" : ""}"><span class="ico">${navIcon(p.id)}</span>${esc(p.label)}${p.id === "attention" && openCount > 0 ? ` <span class="pill review">${openCount}</span>` : ""}</a>`).join("")}</div>` : ""}</span>` : "";
  const person = `<span class="popwrap"><button class="iconbtn${state.topMenu === "user" ? " on" : ""}" data-menu="user" title="${state.me ? esc(state.me.name) : "Sign in"}" aria-label="Your account" aria-expanded="${state.topMenu === "user"}">${state.me?.photo ? avatar(state.me.name, state.me.photo, "md") : ICON_USER}</button>${state.topMenu === "user" ? `<div class="pop" role="menu">${state.me
    ? `<div class="pophead pm-who">${avatar(state.me.name, state.me.photo, "md")}<div><div class="pm-me">${esc(state.me.name)}</div><div class="muted">${state.me.platform ? "Platform administrator" : state.me.email ? esc(state.me.email) : "Signed in from the CRM"}${state.me.storage === "memory" ? " \u00B7 temporary storage" : ""}</div></div></div>${state.me.email || state.me.platform ? "" : `<div class="popnote muted">${state.me.perms.length} AMAL Platform permission${state.me.perms.length === 1 ? "" : "s"} from your CRM role.</div>`}${orgMenu(state.me.orgs, state.me.org, state.me.platform === true, state.me.orgLabels, state.me.orgMarks, state.me.orgKinds)}${state.me.otherSide ? `<button class="item" data-action="switch-side">${MENU_ICONS.swap}Switch to: ${esc(state.me.otherSide)}</button>` : ""}${viewAsMenu(state.me.partners, state.me.funders)}<div class="popsep" role="presentation"></div>${state.me.email ? `<button class="item" data-action="profile-photo">${MENU_ICONS.photo}Profile photo</button>` : ""}<button class="item" data-set-density="${densityOf() === "compact" ? "comfortable" : "compact"}" role="menuitemcheckbox" aria-checked="${densityOf() === "compact"}" title="Compact rows show more of a list on one screen. Kept for you on this computer.">${MENU_ICONS.rows}Compact rows${densityOf() === "compact" ? '<span class="pm-tick" aria-hidden="true">\u2713</span>' : ""}</button>${state.me.email ? `<button class="item" data-action="change-password">${MENU_ICONS.key}Change password</button>` : ""}<button class="item" data-action="sign-out">${MENU_ICONS.signOut}Sign out</button>`
    : `<div class="pophead">Demo<div class="muted">Invented data, nothing is saved.</div></div><label class="popnote muted">Pretend to hold this CRM role<select id="role">${DEMO_ROLES.map((r) => `<option value="${r.id}"${r.id === state.roleId ? " selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label><button class="item" data-action="show-signin">${MENU_ICONS.signIn}Sign in</button>`}</div>` : ""}</span>`;
  const moduleTabs = current?.module && current.pages.length > 1
    ? `<div class="modhead"><b>${esc(current.module.label)}</b><span class="muted">${esc(current.module.blurb)}</span></div><div class="modtabs">${current.pages.map((p) => `<button data-page="${p.id}" class="${p.id === state.page ? "on" : ""}">${esc(p.label)}${p.id === "attention" && openCount > 0 ? ` <span class="pill review">${openCount}</span>` : ""}</button>`).join("")}</div>`
    : "";
  return `<a class="skip" href="#main">Skip to the page</a><div class="app${state.menuCollapsed ? " collapsed" : ""}">
    <aside class="side"><div class="brand"><img class="brand-mark" src="/brand/mark-light.svg" alt="" width="30" height="30"><span>AMAL Platform<small>${esc(state.me?.orgName || (state.live() ? "Your organisation" : "Demo organisation"))}</small></span></div><nav class="nav">${sections}</nav><button type="button" class="menu-toggle" data-action="toggle-menu" aria-expanded="${!state.menuCollapsed}" aria-label="${state.menuCollapsed ? "Expand the menu" : "Collapse the menu"}" title="${state.menuCollapsed ? "Expand the menu" : "Collapse the menu"}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${state.menuCollapsed ? '<path d="M9 6l6 6-6 6"/>' : '<path d="M15 6l-6 6 6 6"/>'}</svg><span class="lbl">Collapse</span></button><div class="foot">${!state.me ? "Demo with invented data. Nothing is saved." : state.me.orgKind === "test" ? "Sandbox: invented data only." : "Live data from your CRM."}</div></aside>
    <header class="top">${state.me ? `<span class="badge-demo${state.me.orgKind === "test" || state.me.org === "mwf-test" ? " badge-test" : state.me.orgKind === "stage" ? " badge-stage" : ""}">${state.me.orgKind === "test" || state.me.org === "mwf-test" ? "SANDBOX · invented data only" : state.me.orgKind === "stage" ? `STAGE · nothing is sent out · ${signInLabel(state.me)}` : signInLabel(state.me)}${state.me.storage === "memory" ? " · TEMPORARY STORAGE, nothing is kept" : ""}</span>` : `<span class="badge-demo">Demo with invented data</span>`}
      <span class="ver" title="The version of this page. If it is not the latest, refresh the page.">${esc(buildLabel())}</span>
      <div class="who"><button type="button" class="iconbtn" data-quick-find title="Find a page (Ctrl K)" aria-label="Find a page" aria-keyshortcuts="Control+K Meta+K">${ICON_FIND}</button>${gear}${person}</div></header>
    <main class="content" id="main" tabindex="-1">${moduleTabs}${frameLists(body)}</main></div>`;
}

/**
 * categories-page.ts
 *
 * What it does: draws the Categories page: the items to sort and the categories they go into (DECISIONS 59).
 * Who calls it: app/draw/page-body.ts and the tests. Depends on: the files it imports. Pure: it takes a View and returns HTML.
 */

import { groupItems } from "../../modules/02-project-rules/categories";
import type { Category, ItemInfo } from "../../modules/02-project-rules/categories";
import { introHtml } from "../shared/intro";
import { categoryName, esc } from "../shared/pages";
import type { View } from "../shared/pages";

// One item as a draggable chip. A suggested category is shown as a hint, never applied on its own.
const chip = (i: ItemInfo, v: View, hint = "") =>
  `<span class="chip${v.selectedItem === i.id ? " sel" : ""}" draggable="true" data-item="${esc(i.id)}">${esc(i.name)} <small>${esc(i.id)}</small>${hint ? ` <em class="sug">suggested: ${esc(hint)}</em>` : ""}</span>`;

const field = (label: string, control: string) => `<label class="fld"><span>${label}</span>${control}</label>`;

// A framework template: defined once, used by any number of categories and items (DECISIONS 59).
export function categoriesPage(v: View): string {
  const items: ItemInfo[] = v.flaggedItems.map((i) => ({ id: i.id, name: i.name }));
  const { unsorted, byCategory } = groupItems(items, v.itemCategories, v.categories);
  const nSuggest = Object.keys(v.suggestions).length;
  const frameworks = v.frameworks ?? [];
  const itemFw = v.itemFramework ?? {};
  const fwName = (id: string) => frameworks.find((f) => f.id === id)?.name ?? "";
  const fwOptions = (cur: string, blank: string) => `<option value="">${esc(blank)}</option>${frameworks.map((f) => `<option value="${esc(f.id)}"${f.id === cur ? " selected" : ""}>${esc(f.name)}</option>`).join("")}`;
  // A category tile: name, how many items, the drop zone. Its default framework is chosen under "Edit". An item can have its own framework.
  const card = (c: Category) => {
    const list = byCategory[c.id] ?? [];
    const own = list.filter((i) => itemFw[i.id] !== undefined).length;
    return `<div class="card fw"><div class="fwname"><b>${esc(c.name)}</b> <span class="muted">(${list.length})</span>${c.frameworkId === "" ? ` <span class="pill unrouted">choose a workflow</span>` : ` <span class="muted">· ${esc(fwName(c.frameworkId))}</span>`}</div>
      <div class="zone" data-drop="${c.id}">${list.map((i) => chip(i, v) + (itemFw[i.id] !== undefined ? ` <small class="muted">${esc(fwName(itemFw[i.id] as string))}</small>` : "")).join("") || `<span class="muted">Drop items here</span>`}</div>
      <details><summary>Edit${own ? ` <span class="muted">(${own} item${own === 1 ? "" : "s"} with its own workflow)</span>` : ""}</summary>
        <div class="fwhead"><input class="title" data-rename="${c.id}" value="${esc(c.name)}" /><button data-remove="${c.id}" title="Remove this category (its items go back to unsorted)">Remove</button></div>
        ${field("Words that suggest this category", `<input data-keywords="${c.id}" value="${esc(c.keywords.join(", "))}" />`)}
        ${field("Default workflow for items in this category (optional)", `<select data-catfw="${c.id}">${fwOptions(c.frameworkId, "Choose...")}</select>`)}
        ${list.length ? `<h4 class="fwtitle">Items that differ from the category</h4><p class="muted">An item follows the category's workflow unless you choose another here.</p>
        <table class="inner"><tbody>${list.map((i) => `<tr><td>${esc(i.name)} <span class="muted">${esc(i.id)}</span></td><td><select data-itemfw="${esc(i.id)}">${fwOptions(itemFw[i.id] ?? "", `Same as category${c.frameworkId ? ` (${fwName(c.frameworkId)})` : ""}`)}</select></td></tr>`).join("")}</tbody></table>` : ""}
      </details></div>`;
  };
  return `
    <h1>Categories</h1>
    ${introHtml(`The CRM says which items need feedback. Drag each item into its category (or tap an item, then tap a category). A category is only a label for reporting. What happens to a gift is decided by its item's workflow, set on the Workflows page. Categories and frameworks are kept in Amal Platform, not in the CRM.`)}
    ${v.message ? `<div class="note">${esc(v.message)}</div>` : ""}
    <div class="actions"><button class="primary" data-action="accept-suggestions"${nSuggest ? "" : " disabled"}>Accept ${nSuggest} suggestion${nSuggest === 1 ? "" : "s"}</button>
      <input id="newcat" placeholder="New category name" /><button data-action="add-category">Add category</button></div>
    <div class="board"><div class="unsorted"><div class="card"><h2>Unsorted items <span class="muted">(${unsorted.length})</span></h2><p class="muted">Work orders for these stay unrouted. Nothing is lost.</p>
      <div class="zone" data-drop="">${unsorted.map((i) => chip(i, v, v.suggestions[i.id] ? categoryName(v.categories, v.suggestions[i.id] as string) : "")).join("") || `<span class="muted">Everything is sorted.</span>`}</div></div></div>
      <div>${v.categories.length ? `<div class="fwgrid">${v.categories.map(card).join("")}</div>` : `<div class="card empty">No categories yet. Add one.</div>`}</div></div>`;
}

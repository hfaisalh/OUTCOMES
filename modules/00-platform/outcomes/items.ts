/**
 * items.ts
 *
 * What it does: The settings of one item: its icon, kind of benefit, units per beneficiary, timeline, and the features of a kind of benefit. Answers: item-icon, item-kind, item-kinds-accept, item-units, item-timeline and kf-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { ICON_IDS } from "../../../app/shared/icons.js";
import { setItemKind, setItemKinds, setItemUnits } from "../../02-project-rules/benefits.js";
import { applyKindAction, type SavedFeatures } from "../../02-project-rules/kind-features.js";
import { setItemTimeline } from "../../02-project-rules/timeline.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- itemIcon ---
// The icon chosen for an item (DECISIONS 107). An empty icon takes the choice back, so the name's suggestion shows again.
export async function itemIcon(c: OutCtx): Promise<HttpResponse> {
  const { config, str, fail, save, reply } = c;
  const itemId = str("itemId");
  const icon = str("icon");
  if (itemId === "" || itemId.length > 200 || (icon !== "" && !ICON_IDS.includes(icon))) return fail("That icon was not found.");
  const next = { ...(config.itemIcons ?? {}) };
  if (icon === "") delete next[itemId]; else next[itemId] = icon;
  await save({ ...config, itemIcons: next, itemKinds: config.itemKinds ?? {}, itemUnits: config.itemUnits ?? {}, kindFeatures: config.kindFeatures ?? {} });
  return reply({ itemIcons: next });
}

// --- itemKind ---
// The kind of benefit chosen for an item (DECISIONS 143). An empty kind takes the choice back, so the name's suggestion shows again.
export async function itemKind(c: OutCtx): Promise<HttpResponse> {
  const { config, str, fail, save, reply } = c;
  const r = setItemKind(config.itemKinds ?? {}, str("itemId"), str("kind"));
  if ("error" in r) return fail(r.error);
  await save({ ...config, itemKinds: r.value, kindFeatures: config.kindFeatures ?? {} });
  return reply({ itemKinds: r.value });
}

// --- itemKindsAccept ---
// Rule (DECISIONS 456): the types suggested from the items' names are taken together, so a new organisation does not choose the same thing item by item.
export async function itemKindsAccept(c: OutCtx): Promise<HttpResponse> {
  const { config, b, fail, save, reply } = c;
  const r = setItemKinds(config.itemKinds ?? {}, b["kinds"]);
  if ("error" in r) return fail(r.error);
  await save({ ...config, itemKinds: r.value, kindFeatures: config.kindFeatures ?? {} });
  return reply({ itemKinds: r.value, message: `${r.count} type${r.count === 1 ? "" : "s"} chosen.` });
}

// --- itemUnits ---
// The units that make one whole beneficiary of an item (DECISIONS 188). An empty number takes the item's own back, so its workflow's applies.
export async function itemUnits(c: OutCtx): Promise<HttpResponse> {
  const { config, b, str, fail, save, reply } = c;
  const r = setItemUnits(config.itemUnits ?? {}, str("itemId"), b["units"]);
  if ("error" in r) return fail(r.error);
  await save({ ...config, itemUnits: r.value });
  return reply({ itemUnits: r.value });
}

// --- itemTimeline ---
// The timeline of an item (DECISIONS 314): when its journey starts and how long its outcome lives. An empty value takes the item's own choice back, so its workflow's default applies.
export async function itemTimeline(c: OutCtx): Promise<HttpResponse> {
  const { config, b, str, fail, save, reply } = c;
  const r = setItemTimeline(config.itemTimelines ?? {}, str("itemId"), b["part"], b["value"]);
  if ("error" in r) return fail(r.error);
  await save({ ...config, itemTimelines: r.value });
  return reply({ itemTimelines: r.value });
}

// --- kindFeatures ---
// The features of a kind of benefit (DECISIONS 146): the same pure rule the demo uses.
export async function kindFeatures(c: OutCtx): Promise<HttpResponse> {
  const { config, b, fail, save, reply } = c;
  const r = applyKindAction((config.kindFeatures ?? {}) as SavedFeatures, b);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  await save({ ...config, kindFeatures: r.value });
  return reply({ kindFeatures: r.value });
}

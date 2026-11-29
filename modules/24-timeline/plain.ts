/**
 * plain.ts
 *
 * What it does: the small plain-English helpers the timeline uses (DECISIONS 353): a day as DD/MM/YY, a word for a step that has no label, and one event made from a few facts so the builders stay short.
 * Who calls it: records.ts, log.ts, communications.ts, build.ts and the tests. Depends on: types.ts. Pure.
 * Data flow: values in, text or an event out.
 */

import type { Stage, Tone, TimelineEvent, EventLink } from "./types.js";

// Rule: dates are written DD/MM/YY.
export const dmy = (iso: string): string => (iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : iso);

// "basic-details" becomes "Basic details" when a workflow gave the step no label.
export const prettify = (id: string): string => (id === "" ? "" : id.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase()));

interface Facts { id: string; at: string; who?: string; stage: Stage; text: string; status?: string; tone?: Tone; link?: EventLink; source?: "record" | "log" }
export const event = (f: Facts): TimelineEvent => ({ id: f.id, at: f.at, who: f.who ?? "", stage: f.stage, text: f.text, status: f.status ?? "", tone: f.tone ?? "info", ...(f.link ? { link: f.link } : {}), source: f.source ?? "record" });

/**
 * governance-state.ts
 *
 * What it does: the screen state of the Governance pages (DECISIONS 515): the note or refusal to show, which window is open (a due diligence file, a mandate or a call), and what a person has typed and not saved yet, so a redraw never loses it.
 * Who calls it: every Governance page and window, governance-events.ts and governance-ui.ts. Depends on: the form shape only, so the pages that read it can be tested without a browser.
 *
 * Rule: what is typed is kept as a draft by the form it belongs to (profile, protocol, or the id of a file, mandate or call). A draft is laid over the saved form when it is drawn, and dropped when a save of that form is accepted.
 */

import type { FormData } from "../../modules/36-governance/forms";

export type WinKind = "" | "file" | "mandate" | "call" | "mou";
export interface GovUi { note: string; error: string; win: { kind: WinKind; id: string }; drafts: Record<string, FormData>; askDecline: boolean /* the "why" box is open: declining a mandate, or ending an MoU */ }
export const govUi: GovUi = { note: "", error: "", win: { kind: "", id: "" }, drafts: {}, askDecline: false };

// The saved form with any draft laid over it.
export const shown = (key: string, saved: FormData): FormData => { const d = govUi.drafts[key]; return d ? { values: { ...saved.values, ...d.values }, rows: { ...saved.rows, ...d.rows } } : saved; }; // what is typed lies over what is saved; a field the page does not draw (a file's ID, its version) keeps its saved value
export const isDraft = (key: string): boolean => govUi.drafts[key] !== undefined;

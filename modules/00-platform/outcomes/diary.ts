/**
 * diary.ts
 *
 * What it does: the updates diary of a project (dry-*, DECISIONS 530): add a dated update, end a wait, remove an update. Answers: dry-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the saved setup and the helpers) and the pure rules of modules/38-diary/diary.ts.
 * Data flow: the request body and the saved diary in; the diary saved and sent back with a message, or a refusal in words.
 *
 * Rules:
 * - Rule: the server stamps who typed an update and when. A request cannot say it was someone else.
 * - Rule: removing an update needs the Delete level, checked before this file is reached, by the word "remove" in the action.
 * - Rule: a block set or cleared is written to the change log, without the words of the update: they may hold what should not be copied about.
 */

import { applyDiaryAction, emptyDiary, type Diary } from "../../38-diary/diary.js";
import type { HttpResponse } from "../http.js";
import type { OrgConfig } from "../store.js";
import type { OutCtx } from "./context.js";

// What is sent to the page: the entries of projects that still exist.
export const diaryView = (config: OrgConfig): Diary => { const d = config.diary ?? emptyDiary(), ids = new Set((config.giftProjects ?? []).map((g) => g.id)); return { ...d, entries: d.entries.filter((e) => ids.has(e.projectId)) }; };

export async function diaryAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, at, a, S, fail, save, reply } = c;
  const r = applyDiaryAction(config.diary ?? emptyDiary(), b, a.claims.name, at, new Set(S.giftProjects.map((g) => g.id)));
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  await save({ ...config, diary: r.value });
  config.diary = r.value;
  const action = String(b["action"]), blocked = action === "dry-add" && typeof b["waitingFor"] === "string" && b["waitingFor"].trim() !== "";
  if (blocked || action !== "dry-add") { try { await d.store.addChanges(org, [{ at, by: a.claims.name, action, section: "diary", key: typeof b["id"] === "string" ? b["id"] : String(b["projectId"] ?? ""), change: action === "dry-remove" ? "removed" : "added", record: { note: blocked ? "A wait was recorded." : r.message } }]); } catch (e) { console.error("change log not written", e); } }
  return reply({ diary: diaryView(config), diaryNote: { message: r.message } });
}

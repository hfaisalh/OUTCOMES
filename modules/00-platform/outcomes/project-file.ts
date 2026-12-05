/**
 * project-file.ts
 *
 * What it does: files one piece of evidence (a photo, a bill, a scan) in a project's own folder of the document store, and gives back its link to put on an update or a distribution (DECISIONS 533). Answers: pjf-upload { projectId, label, date, name, mime, base64 }.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts, the filing rules and the Google Drive connector (modules/37-doc-store), and the host side in Deps.
 * Data flow: the project and the file -> checked (project, kind, size) -> its folder and name worked out -> filed in the store -> the link back to the page. Nothing is saved here: the link is saved when the update or the distribution is.
 *
 * Rules:
 * - Rule: AMAL Platform keeps no copy. The file goes to the organisation's own store; who can open it is decided by that store's sharing, not by the link.
 * - Rule: the folder and the name are AMAL Platform's choice, never the uploader's (filing.ts).
 * - Rule: refused, in words, while the store is off, its key is missing, the file is of a kind not taken, or larger than can pass through.
 * - Rule: each file is written to the change log with the project and who, never the file or its link.
 * - Rule (privacy): a photo can show a person. The page reminds the uploader; no machine can check it.
 */

import { evidenceName, MAX_THROUGH_BYTES, projectPath, safeName, uploadRefusal } from "../../37-doc-store/filing.js";
import { fileInGoogleDrive } from "../../37-doc-store/google-drive-files.js";
import { emptyDocStore } from "../../37-doc-store/settings.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

export async function projectFileUpload(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, at, a, S, fail, reply } = c;
  const store = config.docStore ?? emptyDocStore();
  if (!store.enabled || !d.docStore) return fail("The document store is not switched on. Set it up under Data, Document store.");
  const g = S.giftProjects.find((x) => x.id === b["projectId"]);
  if (!g) return fail("That project was not found.");
  const uploaded = typeof b["name"] === "string" ? b["name"] : "", base64 = typeof b["base64"] === "string" ? b["base64"] : "";
  if (!/^[A-Za-z0-9+/=]*$/.test(base64)) return fail("The file did not arrive whole. Try again.");
  const refusal = uploadRefusal(uploaded, Math.floor((base64.length * 3) / 4), MAX_THROUGH_BYTES);
  if (refusal) return fail(refusal);
  const label = safeName(typeof b["label"] === "string" && b["label"].trim() !== "" ? b["label"] : "Evidence", 60), date = typeof b["date"] === "string" ? b["date"] : "";
  const filed = await fileInGoogleDrive(store, d.docStore.key(store.secretName), d.docStore.fetch, Math.floor(d.nowMs() / 1000), {
    path: projectPath(g.name), name: evidenceName(label, date, at, uploaded), mime: typeof b["mime"] === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(b["mime"]) ? b["mime"] : "application/octet-stream", base64,
  });
  if ("error" in filed) return fail(filed.error);
  try { await d.store.addChanges(org, [{ at, by: a.claims.name, action: "pjf-upload", section: "project-files", key: g.id, change: "added", record: { project: g.name, label } }]); } catch (e) { console.error("change log not written", e); }
  return reply({ projectFile: { link: filed.value.link, name: filed.value.name } });
}

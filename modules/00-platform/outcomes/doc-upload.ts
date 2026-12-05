/**
 * doc-upload.ts
 *
 * What it does: takes one uploaded document or policy of the organisation's own profile and files it in the document store (DECISIONS 521). Answers: gov-doc-upload { field, name, mime, base64 }.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts, which has checked the person may edit Governance. Depends on: context.ts, the profile rules (modules/36-governance/profile.ts), the filing rules and the Google Drive connector (modules/37-doc-store), and the host side in Deps.
 * Data flow: the line it is for and the file -> checked (kind, size) -> its folder and name worked out -> filed in the store, the older version moved to Superseded -> the profile's line marked held with the link, the file's ID and the version.
 *
 * Rules:
 * - Rule: OUTCOMES keeps no copy. The file goes to the store and only its ID, link and version are saved.
 * - Rule: the folder and the name are OUTCOMES' choice, never the uploader's (filing.ts).
 * - Rule: an upload is refused, in words, while the store is off, its key is missing, the file is of a kind not taken, or larger than can pass through.
 * - Rule: each upload is written to the change log with the line, the version and who, never the file or its link.
 */

import { featureOn } from "../../20-platform/features.js";
import { fileHeld, heldLine, versionOf } from "../../36-governance/profile.js";
import { emptyGovernance, withMous } from "../../36-governance/types.js";
import { fileName, folderPath, MAX_THROUGH_BYTES, uploadRefusal } from "../../37-doc-store/filing.js";
import { fileInGoogleDrive } from "../../37-doc-store/google-drive-files.js";
import { emptyDocStore } from "../../37-doc-store/settings.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

export async function docUpload(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, at, a, fail, save, reply } = c;
  if (!featureOn(config.features, "governance")) return fail("Governance is not switched on for this organisation.");
  const store = config.docStore ?? emptyDocStore();
  if (!store.enabled || !d.docStore) return fail("The document store is not switched on. Set it up on the Organisation page, under Document store.");
  const line = heldLine(b["field"]);
  if (!line) return fail("That is not a document or a policy of the profile.");
  const uploaded = typeof b["name"] === "string" ? b["name"] : "", base64 = typeof b["base64"] === "string" ? b["base64"] : "";
  if (!/^[A-Za-z0-9+/=]*$/.test(base64)) return fail("The file did not arrive whole. Try again.");
  const refusal = uploadRefusal(uploaded, Math.floor((base64.length * 3) / 4), MAX_THROUGH_BYTES);
  if (refusal) return fail(refusal);
  const g = withMous(config.governance ?? emptyGovernance());
  const version = versionOf(g.profile, line.field) + 1, was = g.profile.form.values[`${line.field}.file`];
  const filed = await fileInGoogleDrive(store, d.docStore.key(store.secretName), d.docStore.fetch, Math.floor(d.nowMs() / 1000), {
    path: folderPath("own", "", line.section), name: fileName(line.label, version, g.profile.form.values[`${line.field}.date`] ?? at.slice(0, 10), uploaded),
    mime: typeof b["mime"] === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(b["mime"]) ? b["mime"] : "application/octet-stream", base64, ...(was ? { replaces: was } : {}),
  });
  if ("error" in filed) return fail(filed.error);
  const next = { ...g, profile: fileHeld(g.profile, line.field, filed.value, { by: a.claims.name, at }) };
  await save({ ...config, governance: next });
  config.governance = next;
  try { await d.store.addChanges(org, [{ at, by: a.claims.name, action: "gov-doc-upload", section: "governance", key: line.field, change: "added", record: { line: line.label, version } }]); } catch (e) { console.error("change log not written", e); }
  return reply({ governance: next, governanceNote: { message: `${line.label} was filed as version ${version}: "${filed.value.name}".${was ? " The version before it was moved to Superseded." : ""} Confirm the profile as current when you are done.` } });
}

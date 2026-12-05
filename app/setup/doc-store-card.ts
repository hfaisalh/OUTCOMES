/**
 * doc-store-card.ts
 *
 * What it does: the Document store page in Data (DECISIONS 520, moved from the Organisation page by DECISIONS 523): which kind of store, the shared drive and master folder OUTCOMES files into, the name of the host setting that holds its key, whether that key is there, and a Test button. It also holds the last result of a save or a test, shown on the card.
 * Who calls it: app/draw/page-body.ts (the page) and app/outcomes/live-reply.ts (the result). Depends on: modules/37-doc-store/settings.ts, the switch, and esc from app/shared/pages.ts. The card is pure: a View in, HTML out.
 * Data flow: the saved settings and what the host holds -> the card. The buttons are handled in doc-store-events.ts.
 *
 * Rules:
 * - Rule: the key is never typed, shown or sent here. The card says only whether it is on the host, and shows the service account's address so an administrator knows which address to add to the drive.
 * - Rule: the result of a test is said in words on the card, where the person pressed.
 */

import { emptyDocStore, STORE_KINDS, type StoreTest } from "../../modules/37-doc-store/settings";
import { esc, type View } from "../shared/pages";
import { switchHtml } from "../shared/switch";

// The last result of a save or a test.
export const storeUi: { note: StoreTest | null; busy: boolean } = { note: null, busy: false };
export const noteStoreTest = (r: StoreTest): void => { storeUi.note = r; };

export function docStoreCard(v: View): string {
  if (!v.live) return ""; // the store is saved with the organisation, so the card is only for one that is signed in
  const s = v.docStore?.settings ?? emptyDocStore(), host = v.docStore?.host ?? { secretFound: false, account: "" };
  const kind = STORE_KINDS.find((k) => k.id === s.kind) ?? STORE_KINDS[0]!;
  const note = storeUi.note ? `<div class="note${storeUi.note.ok ? "" : " warnnote"}" role="status">${storeUi.note.ok ? "" : "<b>Not done:</b> "}${esc(storeUi.note.message)}</div>` : "";
  const key = host.secretFound
    ? `<span class="pill ready">Key found on the host</span>${host.account ? ` <span class="muted">Service account: <b>${esc(host.account)}</b>. Add this address to the shared drive as a Content manager.</span>` : ' <span class="pill review">It is not a service account key</span>'}`
    : `<span class="pill unrouted">Key not on the host yet</span> <span class="muted">Whoever looks after the hosting adds it under the name below. It is never typed here.</span>`;
  return `<div class="card ds" id="org-docstore"><div class="op-head"><h2>Document store</h2><span class="pill ${s.enabled ? "ready" : ""}">${s.enabled ? "On" : "Off"}</span></div>
    <p class="muted">Where documents are kept. A document is uploaded in Amal Platform and filed by Amal Platform in your own store, under one folder structure. Amal Platform keeps the facts and a pointer, never the file. Uploading comes in the next step: this card sets up and tests the connection.</p>
    ${note}
    <div class="ds-grid">
      <label class="wf-field"><span>Kind of store</span><select id="ds-kind">${STORE_KINDS.map((k) => `<option value="${k.id}"${k.id === s.kind ? " selected" : ""}>${esc(k.label)}</option>`).join("")}</select></label>
      <label class="wf-field"><span>Shared drive (its ID, or its address pasted from the browser)</span><input id="ds-drive" value="${esc(s.driveId)}" autocomplete="off" spellcheck="false"></label>
      <label class="wf-field"><span>Master folder inside it (optional)</span><input id="ds-folder" value="${esc(s.folderId)}" autocomplete="off" spellcheck="false"></label>
      <label class="wf-field"><span>Name of the host setting that holds the key</span><input id="ds-secret" value="${esc(s.secretName)}" autocomplete="off" spellcheck="false"></label>
    </div>
    <p class="muted">${esc(kind.what)}</p>
    <p class="ds-key">${key}</p>
    <div class="ds-actions">${switchHtml({ label: "Document store on", on: s.enabled, attrs: 'id="ds-enabled"', hint: "Off: nothing is filed. Switching it on needs a shared drive." })}
      <span class="actions"><button type="button" class="primary" data-ds="save">Save</button><button type="button" data-ds="test"${storeUi.busy ? " disabled" : ""}>${storeUi.busy ? "Testing…" : "Test the connection"}</button></span></div>
    <p class="muted">The test only reads: it changes nothing in the drive. Setting it up is in docs/knowledge/document-store-google-setup.md.</p></div>`;
}

// The page: Data, Document store.
export const docStorePage = (v: View): string => `<h1>Document store</h1><p class="sub">Where this organisation's documents are kept. Amal Platform files what is uploaded into your own store and keeps only a pointer.</p>${docStoreCard(v) || '<div class="empty">The document store is set once you are signed in to an organisation.</div>'}`;

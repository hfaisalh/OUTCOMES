/**
 * photo-window.ts
 *
 * What it does: the small window where a person chooses, changes or removes their own profile photo (DECISIONS 535).
 * Who calls it: app/account/photo-events.ts. Depends on: the shared round picture (app/shared/avatar.ts). Pure: values in, HTML out.
 *
 * UX: a dialog like every other window; the picture is shown round, as it will appear; one main action (Save photo); what is chosen is not sent until Save.
 */

import { avatar } from "../shared/avatar";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// `shown`: the picture in the circle now (the saved one, or the one just chosen); `changed`: something was chosen or removed and is not saved yet.
export function photoWindowHtml(d: { name: string; shown: string; changed: boolean; saving: boolean; error: string }): string {
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="ph-title"><div class="pf-box small">
    <header role="none" class="gw-head"><div><h2 id="ph-title">Profile photo</h2><div class="gw-sub muted">Shown beside your name to people signed in to your organisation.</div></div><button type="button" data-photo="close" aria-label="Close">Close</button></header>
    <div class="pf-body ph-body">
      <div class="ph-now">${avatar(d.name, d.shown, "lg")}<div><b>${esc(d.name)}</b><div class="muted">${d.shown ? (d.changed ? "Not saved yet" : "Your photo") : "No photo: your initials are shown"}</div></div></div>
      <div class="ph-acts"><label class="btn-like"><input type="file" id="ph-file" accept="image/png,image/jpeg,image/webp" class="sr-only">${d.shown ? "Choose another picture" : "Choose a picture"}</label>${d.shown ? '<button type="button" data-photo="remove">Remove photo</button>' : ""}</div>
      <p class="muted">Any size will do: it is made small and square here, cut from the middle, before it is saved.</p>
      <p class="prp-error ph-error" role="alert"${d.error ? "" : " hidden"}>${esc(d.error)}</p>
      <div class="actions"><button type="button" class="primary" data-photo="save"${d.changed && !d.saving ? "" : " disabled"}>${d.saving ? "Saving…" : "Save photo"}</button><button type="button" data-photo="close">Cancel</button></div>
    </div></div></div>`;
}

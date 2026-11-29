/**
 * page-shell.ts
 *
 * What it does: the frame every page of the hosted report page sits in (DECISIONS 355): a plain HTML document with the organisation's name at the top, its own small stylesheet, a dark mode, and a print stylesheet that leaves only the report on the paper.
 * Who calls it: page-forms.ts and page-report.ts. Depends on: render.ts for escaping only. Pure: text in, text out.
 * Data flow: a title, the organisation's name and the inside of the page in; a complete HTML document out.
 *
 * Rules:
 * - Rule (security): no script is inline and none comes from anywhere but this site. The one script is /report-page.js, which opens the print dialog. Every value put in is escaped here.
 * - Rule: the page tells search engines to leave it alone and tells the browser to send a referrer to no other site (same-origin, not no-referrer, so a form post still carries its Origin).
 * - Rule: nothing on the page is loaded from another site, so opening a report tells no third party anything.
 */

import { escapeHtml } from "../22-templates/render.js";

const CSS = `:root{--bg:#eef1f8;--card:#fff;--ink:#1f2937;--mu:#566070;--line:#e3e8f2;--acc:#284aa0;--bad:#a32d2d;--bad-bg:#fcebeb}
@media (prefers-color-scheme:dark){:root{--bg:#0f1524;--card:#171f33;--ink:#e6e9f2;--mu:#9aa6bf;--line:#2a3550;--acc:#8fa8f0;--bad:#f2a0a0;--bad-bg:#3a1c1c}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.rp-wrap{max-width:680px;margin:0 auto;padding:20px 16px 40px}
.rp-chrome{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}
.rp-org{font-weight:600}
.rp-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:22px}
.rp-card h1,.rp-card h2{margin:0 0 8px;font-size:1.25rem}.rp-card h2{font-size:1.05rem;margin-top:22px}
.rp-mu{color:var(--mu);font-size:.92rem}
.rp-card label{display:block;font-weight:600;margin:14px 0 6px}
.rp-card input[type=password],.rp-card input[type=text]{width:100%;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)}
.rp-btn{font:inherit;font-weight:600;padding:10px 16px;border-radius:10px;border:1px solid var(--acc);background:var(--acc);color:#fff;cursor:pointer;margin-top:14px}
.rp-btn.ghost{background:transparent;color:var(--acc)}
.rp-btn:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
.rp-msg{background:var(--bad-bg);color:var(--bad);border-radius:10px;padding:10px 12px;margin:12px 0}
.rp-mail{overflow-x:auto}.rp-report{padding:0;overflow:hidden}.rp-report section{padding:6px 22px 18px}.rp-report h2{margin-top:14px}.rp-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.rp-steps{padding-left:20px;margin:6px 0}.rp-steps li{margin:4px 0}
.rp-list{list-style:none;padding:0;margin:6px 0}.rp-list li{padding:8px 0;border-top:1px solid var(--line)}
a{color:var(--acc)}
@media print{body{background:#fff;color:#000}.rp-chrome button,.rp-noprint{display:none!important}.rp-wrap{max-width:none;padding:0}.rp-card{border:0;padding:0}}`;

export function shell(title: string, org: string, inner: string, extraHead = ""): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="same-origin"><title>${escapeHtml(title)}</title><style>${CSS}</style>${extraHead}</head><body><div class="rp-wrap" id="rp-top"><header class="rp-chrome"><span class="rp-org">${escapeHtml(org)}</span>{{CHROME}}</header>${inner}</div><script src="/report-page.js" defer></script></body></html>`;
}

// The print button belongs only to the report itself.
export const withPrint = (html: string): string => html.replace("{{CHROME}}", `<button type="button" class="rp-btn ghost" data-print>Download as PDF</button>`);
export const withoutPrint = (html: string): string => html.replace("{{CHROME}}", "");

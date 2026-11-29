/**
 * layout.ts
 *
 * What it does: the shared pieces every starter template is made from (DECISIONS 351): the page, a paragraph, a note, a button, a small table of facts, a progress bar and a photo. They are written the way mail programs read reliably: a table layout, inline styles, a card at most 600 pixels wide, and a button made of a table cell so it shows even where buttons are removed.
 * Who calls it: the starter files in this folder. Depends on: nothing. Pure: text out.
 * Data flow: words and fields in ({{supporter}} and so on), HTML out. The fields are filled in later, when a gift is merged.
 *
 * Rules:
 * - Rule: every cell states its own text and background colour, because some mail programs do not pass colour down and others invert light colours in dark mode. Light text on dark is never relied on; dark mode is a short style block that mail programs with dark support read.
 * - Rule: on a phone the card fills the screen and the side space is smaller (a style block for narrow screens).
 * - Rule: a picture always has alt text, and a table that only lays things out is marked role="presentation" so a screen reader does not read it as data.
 * - Rule: nothing here is unsafe: no script, no form, no web font, no picture from another address. Every starter must pass validate.ts with no warning, and a test checks it.
 */

// Colours that read well in both light and dark: dark text on white, white text on a deep blue button. Dark mode swaps them in the style block.
const INK = "#1f2937", MUTED = "#566070", PAGE = "#f2f4f8", CARD = "#ffffff", ACCENT = "#284aa0", WARN_BG = "#fdf1d8", WARN_INK = "#5c3d00", TRACK = "#d9e0ef";

export const STYLE = `<style>@media (max-width:620px){.tp-card{width:100%!important;border-radius:0!important}.tp-pad{padding-left:18px!important;padding-right:18px!important}.tp-h{font-size:20px!important}}@media (prefers-color-scheme:dark){.tp-bg{background:#0f1524!important}.tp-card{background:#171f33!important}.tp-tx{color:#e6e9f2!important}.tp-mu{color:#aab4c8!important}.tp-note{background:#3a2d10!important;color:#f6dfa6!important}.tp-btn{background:#7f9cf0!important}.tp-btn a{color:#0f1524!important}.tp-track{background:#2a3550!important}.tp-fill{background:#7f9cf0!important}}</style>`;
const META = `<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">`;

const table = (inner: string, extra = ""): string => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"${extra}>${inner}</table>`;

// The page: a grey background, a white card, a heading, the rows, and a line saying who sent it.
export const page = (title: string, rows: string): string =>
  `${META}${STYLE}<table role="presentation" class="tp-bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAGE}" style="background:${PAGE}"><tr><td align="center" style="padding:24px 12px"><table role="presentation" class="tp-card" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${CARD}" style="max-width:600px;width:100%;background:${CARD};border-radius:8px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:${INK}"><tr><td class="tp-pad tp-tx tp-h" style="padding:28px 32px 8px;font-size:22px;line-height:1.3;font-weight:bold;color:${INK}">${title}</td></tr>${rows}<tr><td class="tp-pad tp-mu" style="padding:20px 32px 28px;font-size:12px;line-height:1.5;color:${MUTED}">Sent by {{organisation}}</td></tr></table></td></tr></table>`;

// A paragraph row.
export const p = (inner: string): string => `<tr><td class="tp-pad tp-tx" style="padding:8px 32px;color:${INK}">${inner}</td></tr>`;

// A calm box for something the donor should read, such as a payment that has not arrived.
export const note = (inner: string): string => `<tr><td class="tp-pad" style="padding:8px 32px">${table(`<tr><td class="tp-note" bgcolor="${WARN_BG}" style="background:${WARN_BG};color:${WARN_INK};padding:14px 16px;border-radius:6px">${inner}</td></tr>`)}</td></tr>`;

// A button made of a table cell with a link in it, so it is a real button in every mail program.
export const button = (label: string, link: string): string => `<tr><td class="tp-pad" style="padding:14px 32px 8px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="tp-btn" bgcolor="${ACCENT}" style="background:${ACCENT};border-radius:6px"><a href="{{${link}}}" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">${label}</a></td></tr></table></td></tr>`;

// A plain link in a line of words, for something less important than the button.
export const textLink = (label: string, link: string): string => `<a href="{{${link}}}" style="color:${ACCENT};text-decoration:underline">${label}</a>`;

// A small table of facts: a label, then its value.
export const facts = (rows: [string, string][]): string => `<tr><td class="tp-pad" style="padding:8px 32px">${table(rows.map(([k, v]) => `<tr><td class="tp-mu" width="34%" valign="top" style="padding:4px 12px 4px 0;font-size:14px;color:${MUTED}">${k}</td><td class="tp-tx" valign="top" style="padding:4px 0;font-size:14px;color:${INK}">${v}</td></tr>`).join(""))}</td></tr>`;

// A progress bar drawn with table cells, the width of the filled part being the percent done, which is a field such as 75%.
export const bar = (): string => `<tr><td class="tp-pad" style="padding:8px 32px">${table(`<tr><td class="tp-fill" width="{{percent}}" bgcolor="${ACCENT}" style="background:${ACCENT};height:10px;font-size:0;line-height:0;border-radius:5px">&nbsp;</td><td class="tp-track" bgcolor="${TRACK}" style="background:${TRACK};height:10px;font-size:0;line-height:0">&nbsp;</td></tr>`, ` role="img" aria-label="{{percent}} done"`)}</td></tr>`;

// The beneficiary's photo, shown only inside a has_photo section. The first name is in the alt text, never a surname.
export const photo = (): string => `<tr><td class="tp-pad" style="padding:8px 32px"><img src="{{beneficiary_photo}}" width="240" alt="A photo of {{beneficiary_first_name}}" style="display:block;max-width:100%;height:auto;border-radius:6px"></td></tr>`;

// A section that is shown only when a condition is true.
export const when = (cond: string, inner: string): string => `{{#if ${cond}}}${inner}{{/if}}`;

// The line under a report button that gives the password of the report page, shown only when the organisation protects its reports with a password in the message (DECISIONS 355).
export const password = (): string => when("with_password", p(`To open it, use this password: <b>{{report_password}}</b>`));

// The words shown when payments are behind (DECISIONS 339): what happens if they do not go through.
export const BEHIND = "We have not received your latest payment. If it does not go through, this sponsorship will be detached from you.";

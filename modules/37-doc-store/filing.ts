/**
 * filing.ts
 *
 * What it does: where a document is filed in the organisation's document store, and what its file is called (DECISIONS 520). OUTCOMES keeps one structure under the master folder, so nobody has to decide a folder or a name when they upload.
 * Who calls it: the upload of a document (the next step, DOC2), the connector (google-drive.ts, to make the folders) and the tests. Depends on: nothing. Pure: what the document is in; its folder path and file name out.
 *
 * The structure:
 *   Our organisation / Documents | Policies | Identity (restricted) | Superseded
 *   Partners / <organisation> / Due diligence received | MoU | Funding agreements | Identity (restricted) | Superseded
 *   Funders  / <organisation> / the same
 *   Other organisations / <organisation> / the same
 *   Projects / <project> / Evidence            (DECISIONS 533: what is attached to an update or a distribution)
 *
 * Rules:
 * - Rule: a file is named by what it is, its version and its date, never by what the person's computer called it: "Registration certificate v2 2026-03-01.pdf".
 * - Rule: a name never holds a character a file system refuses, and is never longer than 120 characters before its ending.
 * - Rule (DECISIONS 520): identity documents have a folder of their own, so its access can be kept tighter than the rest.
 * - Rule: an older version moves to Superseded beside its section and is kept.
 */

export type Owner = "own" | "partner" | "funder" | "other";
export type Section = "Documents" | "Policies" | "Due diligence received" | "MoU" | "Funding agreements" | "Identity (restricted)";
export const SUPERSEDED = "Superseded";
export const OWN_FOLDER = "Our organisation";
const OWNER_FOLDER: Record<Exclude<Owner, "own">, string> = { partner: "Partners", funder: "Funders", other: "Other organisations" };
export const PROJECTS_FOLDER = "Projects";
export const TOP_FOLDERS = [OWN_FOLDER, ...Object.values(OWNER_FOLDER), PROJECTS_FOLDER];

// A name that any file system takes: no slashes or reserved characters, no leading or trailing dots or spaces.
export function safeName(raw: string, max = 120): string {
  const s = raw.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+|\.+$/g, "").trim();
  return (s === "" ? "Unnamed" : s).slice(0, max).trim();
}

/** The folders a document sits in, from the master folder down. */
export function folderPath(owner: Owner, orgName: string, section: Section, superseded = false): string[] {
  const base = owner === "own" ? [OWN_FOLDER] : [OWNER_FOLDER[owner], safeName(orgName, 80)];
  return [...base, section, ...(superseded ? [SUPERSEDED] : [])];
}

// The ending of a file, kept from what was uploaded when it is a plain one; anything odd is dropped.
export const extensionOf = (uploaded: string): string => { const m = /\.([A-Za-z0-9]{1,8})$/.exec(uploaded.trim()); return m ? `.${(m[1] as string).toLowerCase()}` : ""; };

/** The name a file is given: what it is, its version and its date, with the ending of what was uploaded. */
export function fileName(label: string, version: number, date: string, uploaded: string): string {
  const day = /^\d{4}-\d{2}-\d{2}/.test(date) ? ` ${date.slice(0, 10)}` : "";
  return `${safeName(`${label} v${Math.max(1, Math.round(version))}${day}`)}${extensionOf(uploaded)}`;
}

// Kinds of file a document store takes: papers and scans. Anything that can run is refused.
export const ALLOWED_ENDINGS = [".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".odt", ".ods"];
export const MAX_BYTES = 25 * 1024 * 1024;
// Rule (DECISIONS 521): for now a file passes through OUTCOMES on its way to the store, and the host takes about 4 MB in one request. So an upload is held to 3 MB until sending straight from the browser to the store is proven on a real drive.
export const MAX_THROUGH_BYTES = 3 * 1024 * 1024;
export function uploadRefusal(uploaded: string, bytes: number, most = MAX_BYTES): string {
  const ext = extensionOf(uploaded);
  if (!ALLOWED_ENDINGS.includes(ext)) return `That kind of file is not taken${ext ? ` (${ext})` : ""}. Use a PDF, an image, or a Word or Excel file.`;
  if (!(bytes > 0)) return "The file is empty.";
  if (bytes > most) return `The file is larger than ${Math.round(most / 1024 / 1024)} MB. Send a smaller scan.`;
  return "";
}

// --- A project's evidence (DECISIONS 533) ---
/** The folder a project's evidence sits in, from the master folder down. */
export const projectPath = (projectName: string): string[] => [PROJECTS_FOLDER, safeName(projectName, 80), "Evidence"];
/**
 * The name a piece of evidence is given: its day, what it belongs to ("Update", "Distribution Sample Town") and the time it was filed, so two files of one day never share a name.
 * `at` is the moment it was filed, as an ISO time.
 */
export function evidenceName(label: string, date: string, at: string, uploaded: string): string {
  const day = /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : at.slice(0, 10), time = at.slice(11, 19).replace(/:/g, "");
  return `${safeName(`${day} ${label} ${time}`)}${extensionOf(uploaded)}`;
}

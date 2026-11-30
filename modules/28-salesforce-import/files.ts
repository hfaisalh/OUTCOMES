/**
 * files.ts
 *
 * What it does: recognises the two Salesforce export files by their column headings, and says in plain words what is missing (DECISIONS 386).
 * Who calls it: adapter.ts. Depends on: nothing. Pure.
 * Data flow: parsed CSV records of each chosen file in; the gifts table, the tags table and any problems out.
 *
 * Rules:
 * - Rule: a file is recognised by its headings, never by its name or the order it was chosen in.
 * - Rule: a missing column refuses the file with its name. Nothing is guessed.
 * - Rule: only the columns listed here are ever read, so contact details in a file are never taken.
 */

export type SfRecord = Record<string, string>;

// The "Gift Batch Upload Report" columns (gift lines, one row for each designation).
export const GIFT_COLUMNS = [
  "Name", "Legacy Donor Name", "Legacy Reference No.", "Donation Date", "Status", "Converted Original Amount", "Payment Method", "Channel",
  "Outcome Activity: Name", "Outcome Activity: Benefit: Benefit Name", "Intention", "Website Order Id", "Gift Commitment: Name", "Quantity",
] as const;
// The gift designations report that carries the implementable tag.
export const TAG_COLUMNS = ["Gift Transaction Designation Name", "Is Implementable?"] as const;

export interface SfFiles { gifts: SfRecord[]; tags: SfRecord[]; problems: string[] }

const missing = (file: SfRecord[], columns: readonly string[]): string[] => columns.filter((c) => !(c in (file[0] ?? {})));

export function recogniseFiles(files: SfRecord[][]): SfFiles {
  const out: SfFiles = { gifts: [], tags: [], problems: [] };
  for (const file of files) {
    if (file.length === 0) { out.problems.push("One file is empty."); continue; }
    if ("Gift Transaction Designation Name" in file[0]! && "Is Implementable?" in file[0]!) out.tags = file;
    else if ("Donation Date" in file[0]! && "Legacy Donor Name" in file[0]!) {
      const lost = missing(file, GIFT_COLUMNS);
      if (lost.length) out.problems.push(`The gift lines file is missing: ${lost.join(", ")}. Export it again with these columns.`);
      else out.gifts = file;
    } else out.problems.push("One file is not a Salesforce export this screen reads. It was left out.");
  }
  if (out.gifts.length === 0 && !out.problems.some((p) => p.startsWith("The gift lines"))) out.problems.push("Choose the gift lines file (donation lines with the website order ID).");
  if (out.tags.length === 0) out.problems.push("Choose the gift designations file, the one with the Is Implementable? column.");
  return out;
}

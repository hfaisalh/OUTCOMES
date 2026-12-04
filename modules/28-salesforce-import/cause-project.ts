/**
 * cause-project.ts
 *
 * What it does: reads a Salesforce activity name as a cause and a project (DECISIONS 497). Salesforce names an activity with the benefit first and
 * then where it goes: "Orphan Sponsorship Aghosh Lahore" is the cause Orphan Sponsorship for the project Aghosh Lahore.
 * Who calls it: adapter.ts, for every gift line. Depends on: nothing. Pure.
 *
 * Rules:
 * - Rule: when the activity name begins with its benefit's name, the benefit is the cause and the rest is the project.
 * - Rule: "Where Most Needed" (or nothing after the benefit) is no project: the gift is general and can go to any project that offers the benefit (DECISIONS 66).
 * - Rule: an activity that does not begin with its benefit ("Sadqah General Aid" under the benefit Sadaqah) is left as it is: the whole name is the cause and no project is guessed.
 */

const tidy = (s: string | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();
const GENERAL = /^where (it is )?(most )?needed( most)?$/i;

export function causeAndProject(activity: string | undefined, benefit: string | undefined): { cause: string; project: string } {
  const a = tidy(activity), b = tidy(benefit);
  if (b === "" || a.toLowerCase() === b.toLowerCase()) return { cause: a, project: "" };
  if (!a.toLowerCase().startsWith(`${b.toLowerCase()} `)) return { cause: a, project: "" };
  const rest = tidy(a.slice(b.length)).replace(/^[-:,]\s*/, "");
  return { cause: b, project: GENERAL.test(rest) ? "" : rest };
}

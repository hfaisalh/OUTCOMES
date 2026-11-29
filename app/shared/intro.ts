/**
 * intro.ts
 *
 * What it does: the line under a page's title (DECISIONS 363). A long explanation is split so a new person sees one plain sentence, and the rest is one press away under "How this works", instead of a wall of text before anything else.
 * Who calls it: the page files that have an explanation under their title (Gifts, Projects, Partners, Assignment, Confirmation and the rest). Depends on: nothing. Pure: a text in, HTML out.
 * Data flow: the page's own words in; a paragraph and, when there is more to say, a closed details block out. No words are removed or changed.
 *
 * Rules:
 * - Rule: a text of 170 characters or fewer, or one with markup in it, is shown as it is.
 * - Rule: the visible part is the first sentence, plus the second when the first is short (under 60 characters), so it still says what the page is for.
 * - Rule: the rest is in a details block, which a keyboard and a screen reader can open, and which is closed by default.
 */

const LIMIT = 170;

export function introHtml(text: string, cls = "sub"): string {
  if (text.length <= LIMIT || text.includes("<")) return `<p class="${cls}">${text}</p>`;
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/);
  if (sentences.length < 2) return `<p class="${cls}">${text}</p>`;
  let take = 1;
  if ((sentences[0] as string).length < 60 && sentences.length > 2) take = 2;
  const lead = sentences.slice(0, take).join(" "), rest = sentences.slice(take).join(" ");
  return `<p class="${cls}">${lead}</p><details class="more"><summary>How this works</summary><p class="muted">${rest}</p></details>`;
}

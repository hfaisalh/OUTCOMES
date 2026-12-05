/**
 * required-mark.ts
 *
 * What it does: the one mark for a field that must be filled: a red star after its label (DECISIONS 538).
 * Who calls it: every form that has a field that must be filled. Depends on: nothing. The look is `.req` in app/theme.css.
 * Data flow: nothing in -> a short piece of HTML to put after the label's words.
 *
 * Rules:
 * - Rule: a field that must be filled shows a red star after its label, the same on every screen. No "needed" or "required" word beside the label.
 * - Rule: the star is for the eye only (aria-hidden). The control itself carries `required` or `aria-required`, which is what a screen reader reads out.
 * - Rule: a field that may be left empty carries no mark. Where it helps, its label says "(optional)".
 * - Rule: the sign-in page has no stars: both of its fields are always needed.
 */

// --- The mark ---
export const REQ = '<abbr class="req" title="Needed" aria-hidden="true">*</abbr>';

/** The mark with a space before it when the field is needed, nothing when it is not. */
export const reqMark = (needed: boolean | undefined): string => (needed ? ` ${REQ}` : "");

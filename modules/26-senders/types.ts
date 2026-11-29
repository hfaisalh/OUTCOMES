/**
 * types.ts
 *
 * What it does: the shapes of the registered senders and the sending rules (DECISIONS 356). A sender is an address an organisation sends from; a rule says which sender, which reply-to and which "to" a kind of message uses.
 * Who calls it: every file in this module, the outbox (modules/23-outbox) and the Communications page. Depends on: nothing. Pure: types and small constants only.
 * Data flow: static. The senders and the rules are saved inside the outbox, with the organisation's setup.
 *
 * Rules:
 * - Rule: a rule applies to the kinds it lists (none listed means every kind) and to one benefit (empty means every benefit). The first rule in the list that fits wins, so a specific rule goes above a general one.
 * - Rule: "confirmed" is the organisation's own statement that the address may send from its mailing tool or CRM. OUTCOMES cannot check it until it sends mail itself (step 5), so it warns about an unconfirmed sender and never blocks.
 */

export interface Sender { id: string; label: string; name: string; address: string; confirmed: boolean }
export interface SendRule { id: string; kinds: string[]; benefit: string; to: string; from: string; fromName: string; replyTo: string }
export interface Senders { senders: Sender[]; rules: SendRule[] }

export const MAX_SENDERS = 20;
export const MAX_RULES = 30;
export const DEFAULT_TO = "{{donor_email}}";

// The variables a rule may use in its "to" and its sender name, and what each one stands for.
export const SEND_VARIABLES: { id: string; what: string }[] = [
  { id: "donor_email", what: "The donor's email address, when the organisation keeps it. Empty otherwise, and the file's email column stays empty" },
  { id: "supporter", what: "The donor's display name" },
  { id: "organisation", what: "The name the organisation signs messages with" },
  { id: "benefit", what: "The benefit the gift paid for" },
  { id: "partner", what: "The partner delivering it" },
  { id: "project", what: "The project it belongs to" },
];

/**
 * sender.ts
 *
 * What it does: the one thing the report page needs from an email service (DECISIONS 355): send a one-time code to a donor's address. It is an interface only. Sending real email is a later step, so no adapter is wired yet and the server says so on the page and in the Communications tab.
 * Who calls it: the server's report handler (modules/00-platform/report-handler.ts), through Deps.codeSender, and the tests, which pass a fake. Depends on: nothing.
 * Data flow: an address, a code and the organisation's name in; whether it was sent out.
 *
 * Rule: a code sender is given the address only at the moment of sending. Nothing here stores it, and it is never logged.
 */

export interface CodeSender { send(to: string, code: string, organisation: string): Promise<boolean> }

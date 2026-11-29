/**
 * types.ts
 *
 * What it does: the shapes of the hosted report page (DECISIONS 355): how a report is protected, what is kept about each try to open it, and the one code a donor is emailed. It sits on the instruction of the outbox (modules/23-outbox/types.ts), so a report page, its secrets and its access log live and move with the message they belong to.
 * Who calls it: every file in this module, the outbox (types.ts, build.ts, request.ts), the server (modules/00-platform/report-handler.ts) and the timeline. Depends on: nothing. Pure: types and small constants only.
 * Data flow: static. Saved inside the outbox, which is saved with the organisation's setup.
 *
 * Rules:
 * - Rule (privacy): the log holds the time and the outcome of each try and nothing about who tried: no address, no browser, no name.
 * - Rule: the password is kept twice at most: as a hash for good, and in plain only until the file that carries it has been downloaded. After that only the hash is left, so a lost file means a reissue.
 * - Rule: a staff screen is never given the hash, the plain password or the code. `publicAccess` (view.ts) blanks them.
 */

export type Protection = "code" | "password";
export type AccessOutcome = "opened" | "wrong" | "locked" | "revoked" | "reissued" | "code-sent";
export interface AccessEntry { at: string; outcome: AccessOutcome }

export interface ReportAccess {
  passwordHash: string; // "scrypt$..." as the accounts use, "" when the message has no password
  passwordPlain: string; // the readable password until the file is downloaded, "" after
  revokedAt: string; // ISO time the link was switched off, "" while it works
  code?: { hash: string; expiresAt: string; tries: number }; // the emailed one-time code, while one is out
  log: AccessEntry[]; // the latest tries, newest last, capped
  opened: number; // how many times the report was opened (a try that got in)
  lastOpenedAt: string; // ISO time, "" when never
  reissued: number; // how many times a new link was made for it
}

export const MAX_TRIES = 5; // wrong tries before a link is locked
export const WINDOW_MS = 15 * 60 * 1000; // the window those tries are counted in, and how long a lock lasts
export const CODE_MINUTES = 10; // how long an emailed code works
export const LOG_CAP = 60; // tries kept per message

export const emptyAccess = (): ReportAccess => ({ passwordHash: "", passwordPlain: "", revokedAt: "", log: [], opened: 0, lastOpenedAt: "", reissued: 0 });

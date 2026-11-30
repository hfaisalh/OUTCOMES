/**
 * account-reset.mjs
 *
 * What it does: the rule for a password reset made from a computer (DECISIONS 371): only the password changes. The rest of the account (name, role, partner, switched on or off, last sign-in) is kept, and so is its place in the list.
 * Who calls it: scripts/create-account.mjs --reset and the test modules/21-standards/account-reset.test.ts. Depends on: nothing. Pure: no database, no files.
 * Data flow: the saved accounts, an email and the new password's hash in; the new list of accounts out.
 *
 * Rules:
 * - Rule: the "must choose a new password" mark is cleared, because the password was typed at the keyboard by the person running the script.
 * - Rule: a switched-off account stays off. Switching it on is done on the Users page.
 */

export function withNewHash(logins, email, hash) {
  return logins.map((l) => {
    if (l.email !== email) return l;
    const { mustChange: _gone, ...rest } = l;
    return { ...rest, hash };
  });
}

# 30 Privileges

**Purpose:** a role is a set of privileges, and the OUTCOMES administrator can change what each role holds (DECISIONS 428). There are three account types (organisation, partner, funder), each with its own roles and its own privileges.

**Words:** a **privilege** is one thing a person may be allowed to do, and it is always a permission the server checks. A **role** is a named set of privileges. An **account type** says whose person it is: the organisation's, a partner's or a funder's.

**Inputs:** the saved changes (`privileges` in the platform's own saved setup: only the roles that were changed, each with the privileges it now holds), and the requests of the Privileges tab of the platform console.

**Outputs:** the roles of a type with what each holds now (`roleSetsOf`), the permissions a person signs in with (`permsFor`, used by `modules/00-platform/logins.ts`), and the new saved changes after one change (`applyPrivilegeAction`).

**Rules:**
- A privilege is in the catalogue only when the server enforces it, so a switch on the screen always does something.
- The Administrator of each type always holds everything and cannot be changed, so nobody can be locked out.
- A role can only hold privileges of its own account type.
- What every account of a type always holds (a partner sees only its own partner's work, a funder only its own proposals) is not a privilege and cannot be switched.
- Only a changed role is saved. The changes are kept once, for every organisation, and reach a person the next time they sign in.

**How to add a finer privilege:** add its check on the server (a new permission name where the action is handled), add one line to `PRIVILEGES` in `catalogue.ts` with its area, name and explanation, and add it to the built-in roles that should hold it. The screen draws it with no other change.

**Not built yet:** making a new role, a person's own exceptions to their role, and privileges per organisation.

**How to test:** `npx vitest run modules/30-privileges modules/00-platform/privileges-handler.test.ts app/platform`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| actions.ts | the changes the OUTCOMES administrator can make to a role's privileges (DECISIONS 428): switch one privilege on or off for a role, or put a role back to its... |
| catalogue.ts | the list of privileges OUTCOMES knows (DECISIONS 428): for each account type (organisation, partner, funder) what a role can be allowed to do, the area of... |
| role-sets.ts | a role as a set of privileges (DECISIONS 428) |
<!-- files:end -->

# 30 Privileges

**Purpose:** a role is a set of privileges, and the OUTCOMES administrator can change what each role holds (DECISIONS 428). There are three account types (organisation, partner, funder), each with its own roles and its own privileges.

**Words:** a **privilege** is one thing a person may be allowed to do, and it is always a permission the server checks. A **role** is a named set of privileges. An **account type** says whose person it is: the organisation's, a partner's or a funder's.

**Inputs:** the saved layers (each may also hold `renamed` and `hidden` for standard roles, DECISIONS 454), lowest first: the platform's (`privileges` in the platform's own saved setup, the standard roles of every organisation) and the organisation's own (`privileges` in its saved setup: its changes and the roles it added, DECISIONS 430). Each layer holds only the roles that were changed and the roles that were added. Also the requests of the Privileges tab of the platform console and of the Roles tab of Users.

**Outputs:** the roles of a type with what each holds now (`roleSetsOf`), the permissions a person signs in with (`permsFor`, used by `modules/00-platform/logins.ts`), and the new saved changes after one change (`applyPrivilegeAction`).

**Rules:**
- A privilege is in the catalogue only when the server enforces it, so a switch on the screen always does something.
- The Administrator of each type always holds everything and cannot be changed, so nobody can be locked out.
- A role can only hold privileges of its own account type.
- What every account of a type always holds (a partner sees only its own partner's work, a funder only its own proposals) is not a privilege and cannot be switched.
- Only a changed role is saved. A higher layer wins: an organisation's set replaces the platform's in that organisation only. A change reaches a person the next time they sign in.
- Only the Administrator is fixed (DECISIONS 454). Every other organisation role belongs to the organisation: a role added in a layer, or any standard role but the Administrator (the organisation's, a partner's or a funder's, DECISIONS 455), can be renamed or removed there, and never while people hold it. A missing added role is read as the least of its type, never the Administrator.
- A new organisation starts with the Administrator only (`adminOnly` in `role-sets.ts`): the other standard roles are MWF's own job titles. Organisations that already exist keep theirs.
- A new organisation role starts empty, from a starting point (`starters.ts`: by what the person does, or by how much they may do), or as a copy of a role that exists. A starting point is only a shortcut and never gives Approve, Settings and people, or Delete.

**How to add a finer privilege:** add its check on the server (a new permission name where the action is handled), add one line to `PRIVILEGES` in `catalogue.ts` with its area, name and explanation, and add it to the built-in roles that should hold it. The screen draws it with no other change.

**A person's exceptions (DECISIONS 431):** `exceptions.ts` applies one person's own exceptions on top of their role (`grant` and `deny` on the account), and gives the rows of the Access panel with where each privilege comes from. An Administrator has none.

**Areas of the work (DECISIONS 433, 453):** `areas.ts` names the eight areas (Gifts, Assignment, Progress, Beneficiaries, Partners and projects, Proposals, Donor communications, Setup), each with a level (None, View, Edit, Delete; DECISIONS 435), says which area every server change belongs to, and reads an older sign-in by the two broad permissions. Edit is checked on the server for every change, and Delete for one that removes a record (a name holding remove, erase, delete or clear); View decides the menu, and for Beneficiaries and Proposals what is sent, and for Donor communications whether the outbox is sent. Donor communications was part of Setup: a set saved with seven areas keeps for it what it held for Setup (`fromSeven`), and is brought up to date at its next change.

**Partner costs and rates (DECISIONS 457):** `costs.ts` holds the "See partner costs and rates" privilege: who may see them (`canSeeCosts`), what the server leaves out of a reply for a person who may not (`withoutCosts`), and how the saved rates are kept when such a person saves a partner (`keepCosts`). A saved set carries a mark (`areas`: 9 today) so an older one keeps what it held.

**How to add a change to an area:** a new action name goes in `EXACT` or `PREFIXED` in `areas.ts`; one that is not listed belongs to Partners and projects.

**Not built yet:** hiding an area's buttons from a View only person, and withholding the records of the other areas from a person with None.

**How to test:** `npx vitest run modules/30-privileges modules/00-platform/privileges-handler.test.ts app/platform`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| actions.ts | the changes that can be made to roles (DECISIONS 428, 430, 433): switch one privilege on or off for a role, set the level of one area of the work (None,... |
| areas.ts | the areas of the work and the level a role holds in each (DECISIONS 433, Delete from DECISIONS 435): None, View, Edit or Delete |
| catalogue.ts | the list of privileges OUTCOMES knows (DECISIONS 428): for each account type (organisation, partner, funder) what a role can be allowed to do, the area of... |
| costs.ts | the "See partner costs and rates" privilege (DECISIONS 457) |
| exceptions.ts | one person's own exceptions to their role (DECISIONS 431) |
| role-sets.ts | a role as a set of privileges (DECISIONS 428, 430) |
| starters.ts | the starting points for a new organisation role (DECISIONS 454) |
<!-- files:end -->
